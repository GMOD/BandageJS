import {
  GRAPH_DEFAULTS,
  LINK_WIDTH_PRESETS,
  NODE_COLOR_PRESETS,
  NODE_PX,
  NODE_WIDTH_PRESETS,
  presetOf,
  readGraphSpec,
  statedSpec,
  withDefaults,
} from '@jbrowse/bandage-core'

import type {
  FacetSetting,
  GraphSpec,
  LayoutModeValue,
  LayoutSpec,
  Shown,
} from '@jbrowse/bandage-core'

export const SPACINGS = [
  { value: 0.5, label: 'Compact' },
  { value: 1, label: 'Default' },
  { value: 2, label: 'Loose' },
  { value: 4, label: 'Very loose' },
]

export const SEPARATIONS = [
  { value: 0.5, label: 'Close' },
  { value: 1, label: 'Default' },
  { value: 3, label: 'Far' },
]

export const THICKNESSES = [
  { value: 3, label: 'Thin' },
  { value: 6, label: 'Default' },
  { value: 10, label: 'Thick' },
  { value: 16, label: 'Very thick' },
]

type Change<V> = (s: GraphSpec, value: V) => GraphSpec

// The parts of haplotype rows a menu switches
export type RowsShownPart = 'rows.ribbons' | 'rows.align'

// The parts of the drawing the menus show or hide, by their place in the spec
export type ShownPart =
  | 'bubbles'
  | 'deletions'
  | 'sites.small'
  | 'paths'
  | 'genes'
  | 'labels.lengths'
  | 'rows'
  | RowsShownPart
  | 'ends'

interface Switch {
  of: (s: GraphSpec) => Shown | undefined
  with: Change<boolean>
}

const SWITCHES: Record<ShownPart, Switch> = {
  bubbles: {
    of: s => s.bubbles,
    with: (s, show) => ({ ...s, bubbles: { ...s.bubbles, show } }),
  },
  deletions: {
    of: s => s.deletions,
    with: (s, show) => ({ ...s, deletions: { ...s.deletions, show } }),
  },
  'sites.small': {
    of: s => s.sites?.small,
    with: (s, show) => ({
      ...s,
      sites: { ...s.sites, small: { ...s.sites?.small, show } },
    }),
  },
  paths: {
    of: s => s.paths,
    with: (s, show) => ({ ...s, paths: { ...s.paths, show } }),
  },
  genes: {
    of: s => s.genes,
    with: (s, show) => ({ ...s, genes: { ...s.genes, show } }),
  },
  'labels.lengths': {
    of: s => s.labels?.lengths,
    with: (s, show) => ({
      ...s,
      labels: { ...s.labels, lengths: { ...s.labels?.lengths, show } },
    }),
  },
  rows: {
    of: s => s.rows,
    with: (s, show) => ({ ...s, rows: { ...s.rows, show } }),
  },
  'rows.ribbons': {
    of: s => s.rows?.ribbons,
    with: (s, show) => ({
      ...s,
      rows: {
        ...s.rows,
        ribbons: { show },
      },
    }),
  },
  'rows.align': {
    of: s => ({ show: s.rows?.align === 'shared' }),
    with: (s, show) => ({
      ...s,
      rows: { ...s.rows, align: show ? 'shared' : undefined },
    }),
  },
  ends: {
    of: s => s.ends,
    with: (s, show) => ({ ...s, ends: { ...s.ends, show } }),
  },
}

// Whether a spec, its defaults filled, shows `part`
export const shownIn = (full: GraphSpec, part: ShownPart) =>
  SWITCHES[part].of(full)?.show === true

export const withShown = (s: GraphSpec, part: ShownPart, show: boolean) =>
  SWITCHES[part].with(s, show)

export const withLayout: Change<LayoutSpec> = (s, layout) => ({
  ...s,
  layout: { ...s.layout, ...layout },
})

// Picking haplotype rows sorts them, joins them by ribbons and lines them up,
// and another layout drops all three, which only its rows draw
export const withMode: Change<LayoutModeValue> = (s, mode) => {
  const {
    sort: _sort,
    ribbons: _ribbons,
    align: _align,
    ...rows
  } = s.rows ?? {}
  return {
    ...withLayout(s, { mode }),
    rows:
      mode === 'walkrows'
        ? { ...rows, sort: 'shared', align: 'shared', ribbons: { show: true } }
        : rows,
  }
}

export const withFacet: Change<FacetSetting['field']> = (s, field) => ({
  ...s,
  facet: field ? { field } : undefined,
})

// The preset the stated node colour is, '' for a colour no preset states
export const nodeColorPreset = (s: GraphSpec) =>
  presetOf(NODE_COLOR_PRESETS, s.nodes?.encoding?.color)?.value ?? ''

export const withNodeColor: Change<string> = (s, preset) => ({
  ...s,
  nodes: {
    ...s.nodes,
    encoding: {
      ...s.nodes?.encoding,
      color: NODE_COLOR_PRESETS.find(p => p.value === preset)?.channel,
    },
  },
})

const nodeWidthChannel = (s: GraphSpec) =>
  withDefaults(s).nodes?.encoding?.strokeWidth

// The preset the node width is, its default filled, '' for a width no preset
// states
export const nodeWidthPreset = (s: GraphSpec) =>
  presetOf(NODE_WIDTH_PRESETS, nodeWidthChannel(s))?.value ?? ''

// How wide the widest node draws: the one width, else the top of the range
export function nodeStrokePx(s: GraphSpec) {
  const width = nodeWidthChannel(s)
  return width?.value ?? width?.scale?.range?.at(-1) ?? NODE_PX
}

const LEAST_PX = GRAPH_DEFAULTS.nodes.encoding.strokeWidth.scale.range[0]

function sized(channel: NodeWidthChannel | undefined, px: number) {
  return channel?.value !== undefined || !channel
    ? { value: px }
    : {
        ...channel,
        scale: { ...channel.scale, range: [LEAST_PX, px] },
      }
}

type NodeWidthChannel = NonNullable<ReturnType<typeof nodeWidthChannel>>

const withNodeWidthChannel = (
  s: GraphSpec,
  strokeWidth: NodeWidthChannel,
): GraphSpec => ({
  ...s,
  nodes: { ...s.nodes, encoding: { ...s.nodes?.encoding, strokeWidth } },
})

// Links follow nodes drawn one width, as they did before link width was its
// own channel
const withUniformLinks = (s: GraphSpec, uniform: boolean): GraphSpec => ({
  ...s,
  links: {
    ...s.links,
    encoding: {
      ...s.links?.encoding,
      strokeWidth: uniform
        ? LINK_WIDTH_PRESETS.find(p => p.value === 'uniform')?.channel
        : undefined,
    },
  },
})

export const withNodeWidth: Change<string> = (s, width) =>
  withUniformLinks(
    withNodeWidthChannel(
      s,
      sized(
        NODE_WIDTH_PRESETS.find(p => p.value === width)?.channel,
        nodeStrokePx(s),
      ),
    ),
    width === 'uniform',
  )

export const withNodeStrokePx: Change<number> = (s, px) =>
  withNodeWidthChannel(s, sized(nodeWidthChannel(s), px))

const KEY = 'panbandage-spec'
const RETIRED_KEY = 'bandagejs-settings'

export function stored<T>(key: string, fallback: T) {
  try {
    const raw = localStorage.getItem(key)
    const value: unknown = raw === null ? fallback : JSON.parse(raw)
    return value
  } catch {
    return fallback
  }
}

export function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

// What a visit does not keep for the next, by its place in the spec: what
// belongs to the graph on screen rather than to how graphs are drawn
export const NOT_KEPT: Readonly<Record<string, string>> = {
  data: "the graph's source and the cut read from it",
  walks: 'the walks lifted',
  'layout.along': 'the walk the graph is drawn along',
  'rows.kept': 'the haplotypes whose rows are kept',
  'genes.data': 'the hubs and assembly genes are read from',
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function without(value: unknown, [head, ...rest]: readonly string[]): unknown {
  return isRecord(value) && head !== undefined
    ? Object.fromEntries(
        Object.entries(value).flatMap(([key, member]) =>
          key !== head
            ? [[key, member]]
            : rest.length > 0
              ? [[key, without(member, rest)]]
              : [],
        ),
      )
    : value
}

// What a visit keeps for the next: the spec less NOT_KEPT
export function persisted(spec: GraphSpec) {
  const kept = Object.keys(NOT_KEPT).reduce<unknown>(
    (left, path) => without(left, path.split('.')),
    spec,
  )
  return statedSpec(readGraphSpec(kept).spec ?? {})
}

// A saved spec this build reads whole, else none: a spec from another build
// starts over from the defaults rather than keep part of it
export function readStored(raw: unknown) {
  return readGraphSpec(raw).spec ?? {}
}

export function loadSpec() {
  try {
    localStorage.removeItem(RETIRED_KEY)
  } catch {}
  return readStored(stored(KEY, {}))
}

export function saveSpec(spec: GraphSpec) {
  store(KEY, persisted(spec))
}
