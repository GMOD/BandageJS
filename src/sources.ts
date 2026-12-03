import { loadGraph, statedSpec } from '@jbrowse/bandage-core'

import { readAddress, retiredQuery, writeSpec } from './address'
import {
  dismiss,
  done,
  fail,
  idle,
  notify,
  pending,
  progress,
  report,
} from './feedback'
import { HPRC_WALKS, cutGbz, walkLinksOf } from './gbz'
import { loadGenes, stopGenes } from './genes'
import { relayout, stopLayout } from './layout'
import { askView } from './linkView'
import { gbzData, gbzOfData } from './query'
import { tooLargeText } from './derived'
import { fetchOk, gfaText, readError } from './read'
import { parseRegion } from './region'
import { remember } from './recent'
import { withLayout } from './settings'
import { siteConfig } from './hubs'
import {
  backboneKey,
  backboneOf,
  linkHubs,
  linkedHubs,
  onBindingChange,
  referenceWindow,
} from './reference'
import {
  abridged as abridgedWalks,
  clearInteraction,
  cutsWholeWalks,
  facts,
  followSpec,
  onSpecChange,
  spec,
  state,
  updateSpec,
} from './state'
import { ui } from './ui'
import { rebuild, showCaption } from './view'
import {
  askWalks,
  askedWalks,
  onWalksChange,
  takeAskedWalks,
  walkSpecs,
} from './walks'

import type { Work } from './feedback'
import type { GbzSource, WalkLinks } from './gbz'
import type { Region } from './jbrowse'
import type { Declaration } from './reference'
import type { Source } from './state'
import type {
  GeneData,
  GraphData,
  GraphSpec,
  LayoutModeValue,
  WalkLayer,
} from '@jbrowse/bandage-core'

let liveOpen = 0
let openAbort: AbortController | undefined
let openWork: Work | undefined

function beginOpen(text: string) {
  openAbort?.abort()
  stopGenes()
  openAbort = new AbortController()
  done(openWork)
  openWork = progress(text)
  const open = ++liveOpen
  dismiss()
  return {
    live: () => open === liveOpen,
    signal: openAbort.signal,
    work: openWork,
  }
}

// The hubs a link named, and the assembly the reference is on where someone
// chose it rather than the hubs' and the site's names finding it, so the link
// finds it again for anyone
function referenceData(): GeneData | undefined {
  const w = referenceWindow()
  const chosen = w && w.how !== 'named' ? w : undefined
  const siteHub = siteConfig().hubs.some(h => h.url === chosen?.hub.url)
  const hubs = [
    ...new Set([
      ...linkedHubs(),
      ...(chosen && !siteHub ? [chosen.hub.url] : []),
    ]),
  ]
  const contigs = chosen
    ? Object.fromEntries(
        chosen.backbone.contigs.flatMap(c =>
          chosen.contigs[c.contig]
            ? [[c.contig, chosen.contigs[c.contig]!]]
            : [],
        ),
      )
    : {}
  const data: GeneData = {
    ...(hubs[0] ? { hub: hubs[0] } : {}),
    ...(chosen ? { assembly: chosen.assembly.name } : {}),
    ...(Object.keys(contigs).length ? { contigs } : {}),
  }
  return Object.keys(data).length ? data : undefined
}

// the path a link asks to draw x along, which the next graph to open takes
let askedAlong = ''

const NODE_LIMIT = 20_000
let nodeLimit = NODE_LIMIT

// what the graph on screen was read from, where a link can read it again
let linkData: GraphData | undefined

// The spec a link states: the settings, the graph's source, the assembly its
// reference is on, the walk it is drawn along and the walks lifted
function linkSpec(data: GraphData): GraphSpec {
  const s = spec()
  const walks = walkSpecs()
  const genes = referenceData()
  return statedSpec({
    ...s,
    data:
      nodeLimit === NODE_LIMIT
        ? data
        : { ...data, limits: { nodes: nodeLimit } },
    layout: { ...s.layout, along: state.referencePath || undefined },
    genes: { ...s.genes, data: genes },
    walks: walks.length ? walks : undefined,
  })
}

export function writeLink() {
  if (linkData) {
    writeSpec(linkSpec(linkData))
  }
}

function setLinkData(data: GraphData | undefined) {
  linkData = data
  if (data) {
    writeLink()
  } else {
    writeSpec(undefined)
  }
}

function declarationOf(genes: GeneData | undefined): Declaration | undefined {
  const assembly = genes?.assembly
  const contigs = genes?.contigs
  return assembly
    ? { assembly, ...(contigs ? { contigs: { ...contigs } } : {}) }
    : undefined
}

// `declare` is the assembly a link or example says the graph's reference is on,
// and `along` the path to draw x along, by default the link's `along` parameter
function openGFA(
  gfa: Source['gfa'],
  {
    declare,
    walks,
    along = askedAlong,
    ...source
  }: Omit<Source, 'gfa'> & {
    declare?: Declaration
    walks?: WalkLayer[]
    along?: string
  },
  onOpen?: () => void,
  maxNodes = nodeLimit,
) {
  askedAlong = ''
  const work = progress('Parsing GFA')
  try {
    const graph = loadGraph(gfa, source.name, {
      referencePath: along || undefined,
    })
    if (graph.nodes.length > maxNodes) {
      notify(
        `${source.name} has ${graph.nodes.length.toLocaleString()} nodes, over the ${maxNodes.toLocaleString()} this page draws by default. A layout that size can take minutes.`,
        false,
        {
          label: 'Draw anyway',
          run: () => {
            openGFA(gfa, { ...source, declare, walks, along }, onOpen, Infinity)
          },
        },
      )
      return
    }
    state.referencePath = graph.referencePath === along ? along : ''
    // the path a walk-anchored cut is first drawn along is the one its region
    // is on
    const regionPath =
      source.regionPath ??
      (source.region && graph.anchoredBy === 'paths'
        ? graph.referencePath
        : undefined)
    const backbone = backboneOf(graph)
    const declared =
      declare && backbone
        ? { ...source.declared, [backboneKey(backbone)]: declare }
        : source.declared
    state.source = { ...source, regionPath, gfa, declared }
    state.region =
      source.region && (!regionPath || graph.referencePath === regionPath)
        ? source.region
        : undefined
    state.graph = graph
    state.layout = undefined
    state.stack = []
    state.modeOverride = undefined
    state.walkLayers = takeAskedWalks(graph, walks)
    clearInteraction()
    document.title = `${source.name} · BandageJS`
    ui.empty.hidden = true
    showCaption()
    loadGenes()
    void relayout()
    onOpen?.()
  } catch (e) {
    fail(e)
  } finally {
    done(work)
  }
}

export async function openUrl(
  url: string,
  extra: {
    description?: string
    region?: Region
    remember?: boolean
    declare?: Declaration
    declared?: Source['declared']
  } = {},
) {
  const name = url.slice(url.lastIndexOf('/') + 1) || url
  const { live, signal, work } = beginOpen(`Fetching ${name}`)
  try {
    const res = await fetchOk(url, { signal }).catch((e: unknown) => {
      throw readError(e, url)
    })
    const text = await gfaText(await res.blob())
    const absolute = new URL(url, location.href)
    const recent = extra.remember
      ? ({ kind: 'url', url: absolute.href, name } as const)
      : undefined
    if (live()) {
      openGFA(
        text,
        {
          name,
          description: extra.description,
          region: extra.region,
          url: absolute.protocol.startsWith('http') ? absolute.href : undefined,
          declare: extra.declare,
          declared: extra.declared,
          recent,
        },
        () => {
          setLinkData({ url, format: { type: 'gfa' } })
          rememberSource()
        },
      )
    }
  } catch (e) {
    if (live() && !signal.aborted) {
      fail(e)
    }
  } finally {
    done(work)
  }
}

// The cut as a link states it, naming only the abridged walks it read in full
function expandedSource({ expand, ...src }: GbzSource, expanded: string[]) {
  return expanded.length ? { ...src, expand: expanded.toSorted() } : src
}

// What a re-cut keeps of the region on screen, or the recent list of a cut
interface Kept {
  declared: Source['declared']
  regionPath: Source['regionPath']
  referencePath: string
  walks: WalkLayer[]
  recent: Source['recent']
}

export async function openGbz(
  src: GbzSource,
  description?: string,
  rememberIt = false,
  declare?: Declaration,
  kept: Partial<Kept> = {},
) {
  const { live, signal, work } = beginOpen('Opening the cut')
  const wholeWalks = cutsWholeWalks()
  // a lifted walk draws its steps, so the cut reads it in full where it fits
  const lifted = kept.walks?.map(l => l.walk) ?? askedWalks()
  try {
    parseRegion(src.region)
    const { gfa, region, sample, expanded, tooLarge } = await cutGbz(
      wholeWalks ? { ...src, snarls: 'overlapping' } : src,
      text => {
        report(work, text)
      },
      signal,
      lifted,
    )
    if (!live()) {
      return
    }
    const cut = expandedSource(src, expanded)
    openGFA(
      gfa,
      {
        name: `${sample} ${src.region}`,
        description,
        region,
        gbz: cut,
        wholeWalks,
        sample,
        declare,
        declared: kept.declared,
        regionPath: kept.regionPath,
        walks: kept.walks,
        along: kept.referencePath,
        recent:
          kept.recent ??
          (rememberIt
            ? { kind: 'gbz', gbz: cut, name: src.region }
            : undefined),
      },
      () => {
        setLinkData(gbzData(cut))
        if (rememberIt) {
          rememberSource()
        }
        if (tooLarge.length) {
          notify(
            tooLargeText(
              tooLarge.map(name => facts().walkLabels.get(name) ?? name),
            ),
            false,
          )
        }
      },
    )
  } catch (e) {
    if (live() && !signal.aborted) {
      fail(readError(e, src.db))
    }
  } finally {
    done(work)
  }
}

export async function openFile(
  file: File | Promise<File>,
  name: string,
  handle?: FileSystemFileHandle,
  declared?: Source['declared'],
) {
  const { live, work } = beginOpen(`Reading ${name}`)
  try {
    const text = await gfaText(await file)
    if (live()) {
      const recent = handle
        ? ({ kind: 'file', handle, name } as const)
        : undefined
      openGFA(text, { name, declared, recent }, () => {
        setLinkData(undefined)
        rememberSource()
      })
    }
  } catch (e) {
    if (live()) {
      fail(e)
    }
  } finally {
    done(work)
  }
}

// Cuts the region on screen again when walk rows came to need whole walks, or
// stopped needing them, and says whether it did. Not while another open is
// under way, which the re-cut would cancel, nor inside a popped bubble, which
// it would close; Back cuts it then.
export function recut() {
  const source = state.source
  if (
    !source?.gbz ||
    pending(openWork) ||
    state.stack.length > 0 ||
    !!source.wholeWalks === cutsWholeWalks()
  ) {
    return false
  }
  void openGbz(source.gbz, source.description, false, undefined, keptOf(source))
  return true
}

function keptOf(source: Source): Partial<Kept> {
  return {
    declared: source.declared,
    regionPath: source.regionPath,
    referencePath: state.referencePath,
    walks: state.walkLayers,
    recent: source.recent,
  }
}

// Cuts the region on screen again where the cut abridged any of `names`,
// with `expand` naming those it reads in full. Not inside a popped bubble,
// which the cut would close.
function recutAbridged(
  names: string[],
  expand: (gbz: GbzSource, abridged: string[]) => GbzSource,
) {
  const source = state.source
  const abridged = names.filter(name => abridgedWalks().has(name))
  if (!source?.gbz || abridged.length === 0 || state.stack.length > 0) {
    return
  }
  void openGbz(
    expand(source.gbz, abridged),
    source.description,
    false,
    undefined,
    keptOf(source),
  )
}

// Cuts the region on screen again with the links `links` names. Not inside a
// popped bubble, which the cut would close.
export function setWalkLinks(links: WalkLinks) {
  const source = state.source
  if (
    source?.gbz &&
    state.stack.length === 0 &&
    walkLinksOf(source.gbz) !== links
  ) {
    void openGbz(
      { ...source.gbz, links },
      source.description,
      false,
      undefined,
      keptOf(source),
    )
  }
}

// Reads the walks named in full, or fails as a too-wide window does
export function expandWalks(names: string[]) {
  recutAbridged(names, (gbz, abridged) => ({
    ...gbz,
    expand: [...(gbz.expand ?? []), ...abridged],
  }))
}

// Reads walks just lifted in full where they fit, as openGbz reads every
// lifted walk
export function readLiftedWalks(names: string[]) {
  recutAbridged(names, gbz => gbz)
}

// Saves the graph on screen to the Open dialog's recent list, with the
// assemblies declared for it, where it was opened to be remembered
export function rememberSource() {
  const s = state.source
  if (s?.recent) {
    void remember({ ...s.recent, declared: s.declared })
  }
}

// Re-reads the graph on screen along the path `along`, its walks still lifted
export function reparse(along: string) {
  const { gfa, ...src } = state.source!
  openGFA(
    gfa,
    { ...src, walks: state.walkLayers, along },
    () => {
      writeLink()
    },
    Infinity,
  )
}

function cancel() {
  const drawing = !!state.layout
  openAbort?.abort()
  liveOpen++
  stopLayout()
  idle()
  if (state.graph && !drawing) {
    rebuild()
    notify('Layout cancelled. Pick a faster one from the Layout menu.', false)
  }
}

ui.cancel.addEventListener('click', cancel)

export type Example = {
  name: string
  description: string
  layout?: LayoutModeValue
} & (
  | { file: string; region?: string }
  | { walks: string; region: string; haplotypes?: string[] }
)

export let examples: Example[] = []

const isExampleList = (list: unknown): list is Example[] => Array.isArray(list)

export async function loadExamples() {
  examples = await fetch('examples/index.json')
    .then(async res => {
      const list: unknown = await res.json()
      return isExampleList(list) ? list : []
    })
    .catch(() => [])
}

export function openExample(x: Example) {
  const mode = x.layout
  if (mode) {
    updateSpec(s => withLayout(s, { mode }))
  }
  if ('file' in x) {
    const url = `examples/${x.file}`
    void openUrl(url, {
      description: x.description,
      region: x.region ? parseRegion(x.region) : undefined,
    })
  } else {
    void openGbz(
      {
        db: x.walks === 'hprc' ? HPRC_WALKS : x.walks,
        region: x.region,
        haplotypes: x.haplotypes,
      },
      x.description,
    )
  }
}

function openFirstExample() {
  if (examples[0]) {
    openExample(examples[0])
  }
}

// The graph a spec names, read and drawn as the spec states
function openLinked(linked: GraphSpec) {
  const { data, walks, ...drawn } = linked
  const { data: genes, ...geneSettings } = drawn.genes ?? {}
  followSpec({ ...drawn, genes: geneSettings })
  askWalks(walks)
  askedAlong = drawn.layout?.along ?? ''
  nodeLimit = data?.limits?.nodes ?? NODE_LIMIT
  linkHubs(
    [genes?.hub ?? []]
      .flat()
      .flatMap(url => URL.parse(url, location.href)?.href ?? []),
  )
  const declare = declarationOf(genes)
  const gbz = data && gbzOfData(data)
  const gfa = data?.format?.type === 'gfa' ? data.url : undefined
  if (gbz) {
    void openGbz(gbz, undefined, true, declare)
  } else if (gfa) {
    const example = examples.find(
      x => 'file' in x && `examples/${x.file}` === gfa,
    )
    void openUrl(gfa, {
      remember: !example,
      description: example?.description,
      region:
        example && 'file' in example && example.region
          ? parseRegion(example.region)
          : undefined,
      declare,
    })
  } else {
    openFirstExample()
  }
}

// The graph the page's address names, with the settings it states, else the
// first example. An address from before the spec says it no longer opens.
export function openFromAddress(hash: string, search: string) {
  const { spec: linked, view, node, problems } = readAddress(hash)
  if (retiredQuery(search)) {
    notify(
      'This link is from an older BandageJS, whose settings sat after "?"; they now sit after "#" as one spec, so ask for a new link',
    )
  } else if (problems.length) {
    notify(`The link does not read: ${problems.join('; ')}`)
  }
  askView({ view, node })
  if (linked) {
    openLinked(linked)
  } else {
    openFirstExample()
  }
}

onBindingChange(writeLink)
onSpecChange(writeLink)
onWalksChange(writeLink)
