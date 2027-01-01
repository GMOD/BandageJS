import {
  LAYOUT_MODES,
  bubbleHalos,
  graphBubbles,
  deletionDrawing,
  deletionEdges,
  facetLifts,
  genePins,
  labelledHaplotypes,
  labelledNodeLengths,
  nodeInk,
  pathLegend,
  tubeMapPicture,
  walkLabelsOf,
  walkLift,
} from '@jbrowse/bandage-core'

import type {
  BubbleHalo,
  DeletionDrawing,
  FacetSetting,
  Fold,
  GeneModel,
  Graph,
  GraphNode,
  GraphSpec,
  LayoutResult,
  MinigraphBubble,
  NodeInk,
  NodeSegment,
  ResolvedGraphSpec,
} from '@jbrowse/bandage-core'

// The last value of `fn`, recomputed when any of `keys` changes identity.
export function memo<K extends unknown[], T>(fn: (...keys: K) => T) {
  let last: { keys: K; value: T } | undefined
  return (...keys: K) => {
    if (!last || keys.some((k, i) => k !== last!.keys[i])) {
      last = { keys, value: fn(...keys) }
    }
    return last.value
  }
}

// whether depth says anything here: a file with no depth reads 1 everywhere
export const depthVaries = memo(
  (graph: Graph) => new Set(graph.nodes.map(n => n.depth)).size > 1,
)

// The walks of a graph, each of those a thread stands for
export const walksRead = (graph: Graph | undefined) =>
  graph?.paths?.flatMap(({ name, members = [name] }) =>
    members.map(walk => ({ name: walk })),
  ) ?? []

// The walks the pickers list, of the graph read where a fold made threads of
// them
export const walkFacts = memo((graph: Graph | undefined) => {
  const listed = walksRead(graph)
  const walkChoices = listed.length ? pathLegend(listed) : []
  return { walkChoices, walkLabels: walkLabelsOf(walkChoices) }
})

export const graphFacts = memo((graph: Graph | undefined) => {
  const deletions = graph ? deletionEdges(graph) : []
  return {
    nodeById: new Map<string, GraphNode>(graph?.nodes.map(n => [n.id, n])),
    allDeletions: deletions,
    placeholders: graph?.nodes.filter(n => n.placeholder).length ?? 0,
    drawable: new Set<string>(
      graph
        ? LAYOUT_MODES.filter(m => m.available(graph)).map(m => m.value)
        : [],
    ),
  }
})

export const labelledLengths = memo((graph: Graph | undefined, on: boolean) =>
  labelledNodeLengths(graph, { lengths: { show: on } }),
)

// who walks each node and link that some haplotypes do not, which the labels count
export const countedHaplotypes = memo(
  (graph: Graph | undefined, labels: GraphSpec['labels']) =>
    labelledHaplotypes(graph, labels),
)

// The bubbles of the graph on screen, `span` the one it was popped out of
export const bubblesOf = memo(
  (graph: Graph | undefined, span: MinigraphBubble | undefined) =>
    graph ? graphBubbles(graph, span) : [],
)

// how wide each node is drawn, a node inside a run of folded sites as wide
// as the run's one stroke
const NO_INK: NodeInk = { halfWidthPx: () => 0, maxHalfWidthPx: 0 }

export const inkOf = memo(
  (
    graph: Graph | undefined,
    spec: ResolvedGraphSpec,
    through: Fold['through'] | undefined,
  ) =>
    graph
      ? nodeInk(graph, graphFacts(graph).nodeById, spec, 0, through)
      : NO_INK,
)
// The halos along the nodes the drawing draws, and none for a bubble whose
// every drawn node lies inside a site the drawing folds
export const drawnHalos = memo(
  (
    halos: BubbleHalo[],
    graph: Graph | undefined,
    positions: Record<string, NodeSegment[]> | undefined,
    _positions: number,
    fold: Fold | undefined,
  ) =>
    !graph || !positions || !fold || fold.nodes.size === 0
      ? halos
      : bubbleHalos(
          graph,
          halos.map(h => h.bubble),
          Object.fromEntries(
            Object.entries(positions).filter(([id]) => !fold.nodes.has(id)),
          ),
        ).filter(h => !h.nodeIds.every(id => fold.within.has(id))),
)

// A graph that isn't open yet draws no deletions, so the drawing reads the
// same way as one with none.
const NO_DELETIONS: DeletionDrawing = {
  shown: [],
  bypassed: new Map(),
  hidden: new Set(),
}

// What a layout draws besides its nodes, recomputed when the layout, its
// positions or a setting it reads changes rather than per frame.
export const drawnExtras = memo(
  (
    graph: Graph | undefined,
    layout: LayoutResult | undefined,
    _positions: number,
    bubblesShown: boolean,
    span: MinigraphBubble | undefined,
    deletionsShown: boolean,
    genesShown: boolean,
    genes: GeneModel[] | undefined,
  ) => {
    const f = graphFacts(graph)
    const positions = layout?.nodePositions
    const tubeMap = layout?.tubeMap
    const onNodes = !tubeMap
    const drawing = graph
      ? deletionDrawing(graph, onNodes ? f.allDeletions : [], deletionsShown)
      : NO_DELETIONS
    return {
      halos:
        bubblesShown && onNodes && graph && positions
          ? bubbleHalos(graph, bubblesOf(graph, span), positions)
          : [],
      genePins:
        genesShown && onNodes && graph && positions && genes
          ? genePins(graph, genes, positions, layout.stranded)
          : [],
      rowLabels: layout?.rowLabels ?? [],
      deletions: drawing.shown,
      drawing,
      picture: tubeMap ? tubeMapPicture(tubeMap) : undefined,
    }
  },
)

// The walks lifted out of the drawing, each in its lane, and while they are
// side by side a lift of each alone, a panel apiece. The reference ramp is a
// neighbour walk per node, so only a lane coloured by reference position reads
// it. A tube map draws every walk as a tube of its own.
export const walkView = memo(
  (
    graph: Graph | undefined,
    resolved: ResolvedGraphSpec,
    drawn: GraphSpec,
    tubeMap: boolean,
    facet: FacetSetting['field'],
    picks: ReadonlyMap<string, readonly string[]>,
  ) => {
    if (!graph || !drawn.walks?.length || tubeMap) {
      return { lift: undefined, panels: undefined }
    }
    const lift = walkLift(graph, resolved, picks)
    return {
      lift,
      panels:
        facet && lift && lift.walks.length > 1
          ? facetLifts(graph, lift, drawn)
          : undefined,
    }
  },
)
