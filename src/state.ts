import {
  GRAPH_DEFAULTS,
  axisScaleOf,
  cutsWholeWalks as wholeWalksRule,
  facetSettingOf,
  fitBesideKey,
  layoutEngineOf,
  layoutModeByValue,
  pathColorsLegible,
  resolveGraphSpec,
  statedSpec,
  threadLayers,
  threadPicks,
  walkSpecOf,
  walkStripApplies,
  withDefaults,
} from '@jbrowse/bandage-core'

import {
  bubblesOf,
  drawnExtras,
  graphFacts,
  memo,
  rowGenesOf,
  rowsOf,
  walkFacts,
  walkView,
} from './derived'
import { coreRegion } from './region'
import { loadSpec, saveSpec, shownIn, withMode, withShown } from './settings'
import { foldedAsRead, stepOf, transformed } from './transform'

import type { GbzSource } from './gbz'
import type { Region } from './jbrowse'
import type { Entry } from './recent'
import type { Declaration } from './reference'
import type { RowsShownPart, ShownPart } from './settings'
import type {
  AbridgedCut,
  Bounds,
  FoldedWalks,
  GeneGaps,
  GeneModel,
  Graph,
  GraphSpec,
  GraphTables,
  KeyMedium,
  LayoutEngineKind,
  LayoutModeValue,
  LayoutResult,
  MinigraphBubble,
  WalkLayer,
  WalkRows,
} from '@jbrowse/bandage-core'

let stated = loadSpec()

// what the spec states, only what differs from the defaults
export const spec = () => stated

const fullOf = memo(withDefaults)

// the stated spec with every default filled
export const full = () => fullOf(stated)

export const shown = (part: ShownPart) => shownIn(full(), part)

export const layoutOf = () => ({ ...GRAPH_DEFAULTS.layout, ...stated.layout })

export const facetOf = () => facetSettingOf(stated.facet)

const specListeners: (() => void)[] = []

export function onSpecChange(listener: () => void) {
  specListeners.push(listener)
}

function setSpec(next: GraphSpec) {
  stated = statedSpec(next)
  for (const listener of specListeners) {
    listener()
  }
}

// Changes the spec, keeping it for the next visit and in the address for a
// link
export function updateSpec(change: (s: GraphSpec) => GraphSpec) {
  setSpec(change(stated))
  saveSpec(stated)
}

// Draws what a link states without keeping it for the next visit: the
// reader's own settings stay theirs until they change one
export function followSpec(linked: GraphSpec) {
  setSpec(linked)
}

// The settings a fold was read for, and `key`, which tells one from another
export interface FoldRead {
  key: string
  spec: GraphSpec
}

// Where the graph on screen came from, so a reference change can re-read it
// and a JBrowse link can name it.
export interface Source {
  // the graph as GFA text or bytes, as the tables a walk file cut makes, or as
  // the fold of a region too large to cut
  gfa: string | Uint8Array | GraphTables | FoldedWalks
  // what that fold was read for: another is read again
  fold?: FoldRead
  name: string
  description?: string
  // the reference window a cut was made for
  region?: Region
  // the path that window is on, for a graph anchored on its walks: another
  // reference path draws x on other coordinates, where the window means
  // nothing
  regionPath?: string
  // an http(s) url JBrowse can fetch the same GFA from
  url?: string
  gbz?: GbzSource
  // what a walk file cut left hollow, and what it missed of the haplotypes
  // asked for in full
  abridged?: AbridgedCut
  // whether the gbz cut followed every snarl a walk leaves the window by, so
  // each haplotype came back as one walk
  wholeWalks?: boolean
  // the reference sample a gbz cut was made on
  sample?: string
  // the assembly the user said each backbone is on, by backboneKey
  declared?: Record<string, Declaration>
  // the Open dialog's entry for the graph, which keeps `declared` with it
  recent?: Entry
}

export const state = {
  source: undefined as Source | undefined,
  // the source's region while it applies, which the anchored layouts, the
  // ramp and the fit read
  region: undefined as Region | undefined,
  // the graph as read, before the spec's transform
  read: undefined as Graph | undefined,
  // the graph on screen: the read graph transformed, or a bubble popped out
  // of it
  graph: undefined as Graph | undefined,
  // the node of the transformed graph that draws each node read, by id
  holder: new Map<string, string>(),
  // each graph a bubble was popped out of, with that bubble
  stack: [] as {
    graph: Graph
    mode: LayoutModeValue
    engine: LayoutEngineKind
    bubble: MinigraphBubble
  }[],
  // the layout a popped bubble draws in place of the chosen one, which it
  // can't take
  modeOverride: undefined as LayoutModeValue | undefined,
  engineOverride: undefined as LayoutEngineKind | undefined,
  // how it draws haplotype rows, where a switch was turned in the bubble
  rowsOverride: undefined as GraphSpec['rows'],
  layout: undefined as LayoutResult | undefined,
  // the mode that drew `layout`, which is force-directed when the chosen one
  // can't draw the graph
  layoutMode: 'force' as LayoutModeValue,
  // how the layout on screen draws its rows, which holds while another is made
  layoutRows: undefined as GraphSpec['rows'],
  referencePath: '',
  // the walks lifted out of the drawing, each with the colour it was given
  walkLayers: [] as WalkLayer[],
  // the genes pinned to the backbone, RefSeq's or a file's, once they arrive
  genes: undefined as GeneModel[] | undefined,
  // the track or file `genes` came from
  genesFrom: undefined as string | undefined,
  // each walk row's genes, on its own contig, by walk name
  walkGenes: undefined as Map<string, GeneModel[]> | undefined,
  // the walk rows with no genes read, by why
  walkGeneNote: undefined as GeneGaps | undefined,
  scale: 1,
  translateX: 0,
  translateY: 0,
  owner: 'fit' as 'fit' | 'user',
  width: 0,
  height: 0,
  legendSize: { width: 0, height: 0 },
  // whether a pointer is held down on the drawing
  gesturing: false,
  // where the pointer is over the drawing, in pane px
  pointer: undefined as { x: number; y: number } | undefined,
  hoveredNode: null as string | null,
  // whether the hovered node is lit from a point on the walk strip
  stripHover: false,
  hoveredEdge: null as number | null,
  selectedNode: null as string | null,
  searchedGene: null as string | null,
  // the walk row picked by a click on its bar, by walk name
  selectedRow: null as string | null,
  positionsVersion: 0,
  built: undefined as { scale: number; bounds: Bounds } | undefined,
  layoutMs: undefined as number | undefined,
  geometryMs: undefined as number | undefined,
}

// The pane the fit maps the drawing into and a force layout is sized for: the
// pane less the key's column down its right edge, so no node or gene pin
// lies under the key
export function layoutFit() {
  return fitBesideKey({
    paneWidth: state.width,
    canvasHeight: state.height,
    legendSize: state.legendSize,
  })
}

// Whether a key drawn since the fit left `room` beside it moves the fit: only
// one that grew, since a mark the scale brings in or out would otherwise move
// the column back and forth without end
export const keyMovesFit = (room: number) =>
  state.owner === 'fit' && layoutFit().width < room

export function effectiveMode() {
  return state.modeOverride ?? layoutOf().mode
}

// How the chosen layout draws its rows: as the spec states, or as picking
// haplotype rows would where a popped bubble draws them in another's place
export const rowsWanted = () =>
  state.modeOverride === 'walkrows'
    ? (state.rowsOverride ?? withMode(stated, 'walkrows').rows)
    : stated.rows

// Shows or hides a part of the rows, in a popped bubble that draws them in
// another layout's place for that bubble alone
export function showRowsPart(part: RowsShownPart, show: boolean) {
  if (state.modeOverride === 'walkrows') {
    state.rowsOverride = withShown({ rows: rowsWanted() }, part, show).rows
  } else {
    updateSpec(s => withShown(s, part, show))
  }
}

const NO_GRAPH: Graph = { name: '', nodes: [], edges: [] }

// The engine the spec states, or the graph's own. A popped bubble keeps to the
// engine of the graph it came out of
export const chosenEngine = () =>
  layoutEngineOf(
    stated.layout,
    state.stack[0]?.graph ?? state.graph ?? NO_GRAPH,
  )

export function effectiveEngine() {
  return state.engineOverride ?? chosenEngine()
}

// Whether the graph on screen is folded by the pane's width, so another width
// folds it anew. One folded as it was read keeps the width it was read at, since
// another takes seconds to read
export const foldsByWidth = () =>
  !!state.read &&
  !state.source?.fold &&
  state.stack.length === 0 &&
  stepOf(stated, 'fold')?.threshold === 'auto'

// What the transform reads of the spec: its steps, and what a fold step's
// threshold and a tube map's fold are measured against, an `auto` threshold
// the pane's px over the window as the exported figure's is
function transformSpecOf(read: Graph): GraphSpec {
  const asked = effectiveMode()
  const mode = layoutModeByValue(asked).available(read) ? asked : 'force'
  return {
    // walk rows draw no nodes to fold, and a fold would leave one row to the
    // haplotypes that share a thread
    transform:
      mode === 'walkrows'
        ? stated.transform?.filter(step => step.type !== 'fold')
        : stated.transform,
    width:
      stepOf(stated, 'fold')?.threshold === 'auto'
        ? state.width || stated.width
        : undefined,
    sites: stated.sites?.encoding && { encoding: stated.sites.encoding },
    layout: { mode },
    data: state.region ? { region: coreRegion(state.region) } : undefined,
  }
}

// The spec a region is read for, which folds its walks as they are read where
// its cut is too large, drawn `along` a path. It is of the chosen layout, since
// opening a region drops one a popped bubble drew in its place
export const foldSpec = (along = ''): GraphSpec => ({
  transform: stated.transform,
  width: state.width || stated.width,
  sites: stated.sites?.encoding && { encoding: stated.sites.encoding },
  rows: stated.rows,
  labels: stated.labels,
  layout: { mode: layoutOf().mode, along: along || undefined },
})

const drawsNodes = (mode: LayoutModeValue) => layoutModeByValue(mode).drawsNodes

// What a fold made now would be read for. The layouts that draw nodes share one
export function foldRead(): FoldRead {
  const { mode } = layoutOf()
  return {
    key: JSON.stringify([
      stated.transform,
      stated.rows?.show,
      stated.labels?.nodes,
      stated.sites?.encoding,
      drawsNodes(mode) || mode,
    ]),
    spec: stated,
  }
}

// Whether the graph on screen was folded as it was read for other settings
export const foldIsStale = () =>
  state.source?.fold !== undefined && state.source.fold.key !== foldRead().key

// Puts back the settings the fold on screen was read for where those chosen
// since need another, and leaves every other setting as it is
export function keepFoldRead() {
  const fold = state.source?.fold
  if (fold && foldIsStale()) {
    updateSpec(s => {
      const drawn = drawsNodes(layoutOf().mode)
        ? s
        : withMode(
            s,
            drawsNodes(state.layoutMode)
              ? state.layoutMode
              : (fold.spec.layout?.mode ?? GRAPH_DEFAULTS.layout.mode),
          )
      return {
        ...drawn,
        transform: fold.spec.transform,
        rows: { ...drawn.rows, show: fold.spec.rows?.show },
        labels: { ...drawn.labels, nodes: fold.spec.labels?.nodes },
        sites: { ...drawn.sites, encoding: fold.spec.sites?.encoding },
      }
    })
  }
}

// Whether folding its variants may draw a region that is too large to cut: the
// spec draws nodes alone, and does not fold them by the pane's width already
export const foldMayFit = () =>
  drawsNodes(layoutOf().mode) &&
  !full().rows?.show &&
  !stated.labels?.nodes &&
  (stated.transform ?? []).every(
    step => step.type === 'fold' && step.threshold !== 'auto',
  )

let transformedLast:
  | { read: Graph; key: string; drawn: ReturnType<typeof transformed> }
  | undefined

function transformedOf(read: Graph) {
  const s = transformSpecOf(read)
  const key = JSON.stringify(s)
  if (transformedLast?.read !== read || transformedLast.key !== key) {
    transformedLast = {
      read,
      key,
      drawn: state.source?.fold ? foldedAsRead(read, s) : transformed(read, s),
    }
  }
  return transformedLast.drawn
}

// Puts the read graph on screen with the spec's transform run on it, unless a
// bubble popped out of it is on screen, dropping the layout of another graph
export function showTransformed() {
  if (state.read && state.stack.length === 0) {
    const drawn = transformedOf(state.read)
    if (drawn.graph !== state.graph) {
      state.layout = undefined
    }
    state.graph = drawn.graph
    state.holder = drawn.holder
  }
}

// The variants the tube map on screen hides, none inside a popped bubble,
// which is drawn as read
export const hiddenVariants = () =>
  state.layout?.tubeMap && transformedLast?.drawn.graph === state.graph
    ? transformedLast?.drawn.hidden
    : undefined

// The graph whose walks the pickers list: the walks read, which a fold step
// folds into threads, or a popped bubble's own
export const walkedGraph = () =>
  state.stack.length > 0 ? state.graph : (state.read ?? state.graph)

const factsOf = memo((graph: Graph | undefined, walked: Graph | undefined) => ({
  ...graphFacts(graph),
  ...walkFacts(walked),
}))

export const facts = () => factsOf(state.graph, walkedGraph())

export const abridged = () => state.source?.abridged

// How the key words a hollow mark: as a promise of a load where the graph is
// a cut that can be made again, and as a plain fact for a file
export const keyMedium = (): KeyMedium => (state.source?.gbz ? 'app' : 'print')

export const derivedBubbles = () =>
  bubblesOf(state.graph, state.stack.at(-1)?.bubble)

// the selected node, while the graph on screen has it
export const selectedNode = () =>
  state.selectedNode ? facts().nodeById.get(state.selectedNode) : undefined

// A saved layout the graph can't take draws force-directed; the setting stays
// for the next graph that can.
export function drawnMode() {
  const m = layoutModeByValue(effectiveMode())
  return state.graph && !facts().drawable.has(m.value)
    ? layoutModeByValue('force')
    : m
}

export const pixelRows = () => state.layout?.pixelRows ?? false
export const axis = () => axisScaleOf(state.scale, pixelRows())
export const tube = () => state.layout?.tubeMap

// The walks lifted as the graph on screen draws them: on a fold, the threads
// that stand for them, with the walks each was lifted for
const layersOn = memo(
  (
    graph: Graph | undefined,
    fold: Graph['threadFold'],
    layers: WalkLayer[],
  ) => {
    const drawn = graph
      ? threadLayers({ paths: graph.paths, threadFold: fold }, layers)
      : layers
    return { drawn, picks: threadPicks(drawn) }
  },
)

// A popped bubble's threads are those of the graph it came out of
const drawnLayers = () =>
  layersOn(
    state.graph,
    state.graph?.threadFold ?? state.stack[0]?.graph.threadFold,
    state.walkLayers,
  )

// The walks highlighted on the path `name` of the graph on screen, which on a
// fold is a thread and stands for several
export const pickedOn = (name: string) =>
  drawnLayers().picks.get(name) ??
  state.walkLayers.map(l => l.walk).filter(walk => walk === name)

const drawSpecOf = memo(
  (
    s: GraphSpec,
    mode: LayoutModeValue,
    layers: WalkLayer[],
    region: Region | undefined,
    tubeMap: boolean,
    engine: LayoutEngineKind | undefined,
  ): GraphSpec => ({
    ...s,
    layout: { ...s.layout, mode, ...(engine ? { engine } : {}) },
    walks:
      layers.length && !tubeMap ? layers.map(l => walkSpecOf(l)) : undefined,
    data: region ? { region: coreRegion(region) } : undefined,
  }),
)

// The spec the drawing is drawn with: the stated settings in the layout the
// graph is drawn in, with the walks lifted, which a tube map draws as tubes
// instead, and the window cut
export const drawSpec = () =>
  drawSpecOf(
    stated,
    drawnMode().value,
    drawnLayers().drawn,
    state.region,
    !!state.layout?.tubeMap,
    // a popped bubble's engine, which its own segments need not name
    state.stack.length > 0 && drawnMode().value === 'force'
      ? effectiveEngine()
      : undefined,
  )

const NO_PICKS: ReadonlyMap<string, readonly string[]> = new Map()

const resolvedOf = memo(
  (
    s: GraphSpec,
    graph: Graph | undefined,
    picks: ReadonlyMap<string, readonly string[]>,
  ) => (graph ? resolveGraphSpec(s, graph, picks).spec : withDefaults(s)),
)

// That spec for core's figure, which finds the threads of a fold that stand for
// the walks highlighted itself, and in a bubble popped out of one is given them
// under the names of those walks
export function drawnFor(): GraphSpec {
  const s = drawSpec()
  const { picks } = drawnLayers()
  const { walkLabels } = facts()
  return !s.walks
    ? s
    : state.graph?.threadFold
      ? { ...s, walks: state.walkLayers.map(l => walkSpecOf(l)) }
      : {
          ...s,
          walks: s.walks.map(walk => {
            const picked = picks.get(walk.name)
            return picked
              ? {
                  ...walk,
                  label: picked.map(p => walkLabels.get(p) ?? p).join(', '),
                }
              : walk
          }),
        }
}

// The drawn spec as core resolves it on the graph on screen: every default
// filled, each domain measured and each lifted walk's colour assigned
export const resolved = () =>
  resolvedOf(drawSpec(), state.graph, drawnLayers().picks)

// What the graph on screen draws where the spec states nothing
export const resolvedDefaults = () => resolvedOf({}, state.graph, NO_PICKS)

export const current = () =>
  drawnExtras(
    state.graph,
    state.layout,
    state.positionsVersion,
    state.layoutMode,
    shown('bubbles'),
    state.stack.at(-1)?.bubble,
    shown('deletions'),
    resolved(),
    state.region,
    shown('genes'),
    state.genes,
    state.walkGenes,
    state.layoutMode === 'walkrows' ? state.height : 0,
    state.layoutRows,
  )

// The lifted walks, and a lift of each alone while they are side by side
export const walks = () =>
  walkView(
    state.graph,
    resolved(),
    drawSpec(),
    !!tube(),
    current().bars ? '' : facetOf().field,
    drawnLayers().picks,
  )

export const pathsDrawn = () =>
  (shown('paths') || !!tube()) &&
  pathColorsLegible(state.graph?.paths?.length ?? 0)

// Walk rows under the drawing: asked for, under a layout that draws nodes and
// not while a tube map or walk rows are still on screen, for a graph with
// walks, and not while a bubble is popped. They measure the walks read: a fold
// step leaves one path to the haplotypes that share a thread, short of the
// sites it hid. A fold made as its walks were read has none to measure
export const stripRows = () =>
  !state.source?.fold &&
  walkStripApplies({
    rows: full().rows,
    mode: drawnMode(),
    drawsPicture: !!tube() || !!current().bars,
    popped: state.stack.length > 0,
    walks: walkedGraph()?.paths?.length ?? 0,
  })
    ? rowsOf(walkedGraph(), state.region)
    : undefined

// The rows the strip draws once the chosen layout is on screen and any popped
// bubble is closed, which its genes are read for ahead of either
export function stripRowsWanted() {
  const root = state.stack[0]
  const graph = state.read ?? root?.graph ?? state.graph
  const mode = root ? layoutModeByValue(root.mode) : drawnMode()
  return !state.source?.fold &&
    walkStripApplies({
      rows: full().rows,
      mode,
      walks: graph?.paths?.length ?? 0,
    })
    ? rowsOf(graph, state.region)
    : undefined
}

export const stripGenes = (bars: WalkRows) =>
  shown('genes') ? rowGenesOf(bars, state.genes, state.walkGenes) : undefined

// Walk rows measure whole walks, which a gbz cut only follows when asked
export function cutsWholeWalks() {
  return wholeWalksRule(layoutModeByValue(layoutOf().mode), {
    rows: full().rows,
  })
}

// A cut of the database the search was made in keeps the gene it framed
export function forgetSearch(sameDatabase: boolean) {
  state.searchedGene = sameDatabase ? state.searchedGene : null
}

export function clearInteraction() {
  state.hoveredNode = null
  state.stripHover = false
  state.hoveredEdge = null
  state.selectedNode = null
  state.selectedRow = null
}
