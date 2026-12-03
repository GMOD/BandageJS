import {
  COLOR_SCHEMES,
  FACET_FIELDS,
  GRAPH_DEFAULTS,
  NODE_COLOR_PRESETS,
  NODE_PX,
  NODE_WIDTHS,
  NODE_WIDTH_PRESETS,
  presetOf,
  readGraphSpec,
  statedSpec,
  withDefaults,
} from '@jbrowse/bandage-core'

import type {
  BubbleSpread,
  ColorScheme,
  FacetSetting,
  GraphSpec,
  LayoutSpec,
  LayoutEngineKind,
  LayoutModeValue,
  LineEnds,
  NodeWidth,
} from '@jbrowse/bandage-core'

// The spec as the drawing reads it until core draws from the resolved spec
export interface Settings {
  mode: LayoutModeValue
  colorScheme: ColorScheme
  nodeWidth: NodeWidth
  engine: LayoutEngineKind
  quality: number
  bubbleSpread: BubbleSpread
  showBubbles: boolean
  showDeletionEdges: boolean
  showSmallSites: boolean
  lineEnds: LineEnds
  drawPaths: boolean
  showGenes: boolean
  nodeLengthLabels: boolean
  walkStrip: boolean
  facet: Facet
  facetColumns: number
  spacing: number
  componentSeparation: number
  nodeThickness: number
}

export type Facet = FacetSetting['field']

// links share the nodes' scale where nodes are drawn by walks
export const linkWidthOf = ({ nodeWidth }: Pick<Settings, 'nodeWidth'>) =>
  nodeWidth === 'walks' ? ('walks' as const) : ('uniform' as const)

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

const SCHEME_OF_PRESET = new Map<string, ColorScheme>([
  ['length', 'node-length'],
  ['rank', 'stable-rank'],
  ['position', 'reference-position'],
])

function colorSchemeOf(preset: string | undefined) {
  const name = SCHEME_OF_PRESET.get(preset ?? '') ?? preset
  return COLOR_SCHEMES.find(s => s.value === name)?.value ?? 'auto'
}

const nodeWidthOf = (preset: string | undefined) =>
  NODE_WIDTHS.find(w => w.value === preset)?.value ?? 'walks'

const facetOf = (field: string | undefined) =>
  FACET_FIELDS.find(f => f.value === field)?.value ?? ''

const { layout: LAYOUT } = GRAPH_DEFAULTS

export function flatOf(spec: GraphSpec): Settings {
  const full = withDefaults(spec)
  const layout = full.layout
  const width = full.nodes?.encoding?.strokeWidth
  return {
    mode: layout?.mode ?? LAYOUT.mode,
    colorScheme: colorSchemeOf(
      presetOf(NODE_COLOR_PRESETS, full.nodes?.encoding?.color)?.value,
    ),
    nodeWidth: nodeWidthOf(presetOf(NODE_WIDTH_PRESETS, width)?.value),
    engine: layout?.engine ?? LAYOUT.engine,
    quality: layout?.quality ?? LAYOUT.quality,
    bubbleSpread: layout?.spread ?? LAYOUT.spread,
    showBubbles: full.bubbles?.show ?? false,
    showDeletionEdges: full.deletions?.show ?? true,
    showSmallSites: full.sites?.small?.show ?? false,
    lineEnds: full.ends?.show === false ? 'stop' : 'tip',
    drawPaths: full.paths?.show ?? false,
    showGenes: full.genes?.show ?? true,
    nodeLengthLabels: full.labels?.lengths?.show ?? true,
    walkStrip: full.rows?.show ?? false,
    facet: facetOf(full.facet?.field),
    facetColumns: full.facet?.columns ?? 0,
    spacing: layout?.spacing ?? LAYOUT.spacing,
    componentSeparation: layout?.separation ?? LAYOUT.separation,
    nodeThickness: width?.value ?? width?.scale?.range?.at(-1) ?? NODE_PX,
  }
}

export const DEFAULTS = flatOf({})

export type Toggle =
  | 'showBubbles'
  | 'showDeletionEdges'
  | 'showSmallSites'
  | 'drawPaths'
  | 'showGenes'
  | 'nodeLengthLabels'
  | 'walkStrip'

type Change<V> = (s: GraphSpec, value: V) => GraphSpec

export const TOGGLES: Record<Toggle, Change<boolean>> = {
  showBubbles: (s, show) => ({ ...s, bubbles: { ...s.bubbles, show } }),
  showDeletionEdges: (s, show) => ({
    ...s,
    deletions: { ...s.deletions, show },
  }),
  showSmallSites: (s, show) => ({
    ...s,
    sites: { ...s.sites, small: { ...s.sites?.small, show } },
  }),
  drawPaths: (s, show) => ({ ...s, paths: { ...s.paths, show } }),
  showGenes: (s, show) => ({ ...s, genes: { ...s.genes, show } }),
  nodeLengthLabels: (s, show) => ({
    ...s,
    labels: { ...s.labels, lengths: { ...s.labels?.lengths, show } },
  }),
  walkStrip: (s, show) => ({ ...s, rows: { ...s.rows, show } }),
}

export const withLayout: Change<LayoutSpec> = (s, layout) => ({
  ...s,
  layout: { ...s.layout, ...layout },
})

export const withEnds: Change<boolean> = (s, show) => ({
  ...s,
  ends: { ...s.ends, show },
})

export const withFacet: Change<Facet> = (s, field) => ({
  ...s,
  facet: field ? { field } : undefined,
})

export const withNodeColor: Change<ColorScheme> = (s, scheme) => ({
  ...s,
  nodes: {
    ...s.nodes,
    encoding: {
      ...s.nodes?.encoding,
      color: NODE_COLOR_PRESETS.find(p => colorSchemeOf(p.value) === scheme)
        ?.channel,
    },
  },
})

const nodeWidthChannel = (s: GraphSpec) =>
  withDefaults(s).nodes?.encoding?.strokeWidth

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

export const withNodeWidth: Change<NodeWidth> = (s, width) =>
  withNodeWidthChannel(
    s,
    sized(
      NODE_WIDTH_PRESETS.find(p => p.value === width)?.channel,
      flatOf(s).nodeThickness,
    ),
  )

export const withNodeThickness: Change<number> = (s, px) =>
  withNodeWidthChannel(s, sized(nodeWidthChannel(s), px))

const KEY = 'bandagejs-spec'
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

// What a visit keeps for the next: the spec less what belongs to the graph on
// screen, its source, its lifted walks, the walk it is drawn along, the rows
// it keeps and the hubs and assembly its genes are read from
export function persisted({ data: _data, walks: _walks, ...spec }: GraphSpec) {
  const { along: _along, ...layout } = spec.layout ?? {}
  const { kept: _kept, ...rows } = spec.rows ?? {}
  const { data: _genes, ...genes } = spec.genes ?? {}
  return statedSpec({ ...spec, layout, rows, genes })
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
