import {
  TRANSFORM_STEPS,
  specTubeMapFold,
  transformedGraph,
} from '@jbrowse/bandage-core'
import { withSwaps } from '@jbrowse/bandage-core/graphTransform'

import type { Graph, GraphSpec, TransformStep } from '@jbrowse/bandage-core'

// What a tube map's fold hides: how many variants, and the bp it hid them
// under, which an `auto` threshold took from the pane's width
export interface HiddenVariants {
  variants: number
  underBp: number
}

// A variant several walks carry counts once
function hiddenBy(
  fold: NonNullable<ReturnType<typeof specTubeMapFold>>,
): HiddenVariants | undefined {
  const variants = new Set(
    [...fold.deviations.values()].flatMap(carried =>
      carried.map(
        d => `${d.start}-${d.end}:${d.bp}${d.inverted ? ' inverted' : ''}`,
      ),
    ),
  ).size
  return variants > 0 ? { variants, underBp: fold.threshold } : undefined
}

// The node of `drawn` that draws each node of `read`, by id
function nodeHolders(read: Graph, drawn: Graph) {
  const kept = new Set(drawn.nodes.map(n => n.id))
  const holderOf = new Map(
    drawn.nodes.flatMap(n =>
      (n.members ?? []).map(name => [name, n.id] as const),
    ),
  )
  return new Map(
    read.nodes.flatMap(({ id, name }) => {
      const holder = kept.has(id) ? id : holderOf.get(name)
      return holder === undefined ? [] : [[id, holder] as const]
    }),
  )
}

// A graph folded as it was read, as `transformed` gives one it folds
export const foldedAsRead = (read: Graph, spec: GraphSpec) => ({
  graph: withSwaps(read, spec),
  hidden: undefined,
  holder: new Map(read.nodes.map(n => [n.id, n.id])),
})

// The graph a spec's transform draws, by core's transformedGraph a step at a
// time, with the node on it that draws each node read, by id, and what a tube
// map's fold hid
export function transformed(read: Graph, spec: GraphSpec) {
  const steps = spec.transform ?? []
  return steps.reduce<{
    graph: Graph
    holder: Map<string, string>
    hidden?: HiddenVariants
  }>(
    ({ graph, holder, hidden }, step) => {
      const stepSpec = { ...spec, transform: [step] }
      const fold = specTubeMapFold(graph, stepSpec)
      const next = fold?.graph ?? transformedGraph(graph, stepSpec)
      const held = nodeHolders(graph, next)
      return {
        graph: next,
        hidden: fold ? hiddenBy(fold) : hidden,
        holder: new Map(
          [...holder].flatMap(([id, at]) => {
            const to = held.get(at)
            return to === undefined ? [] : [[id, to] as const]
          }),
        ),
      }
    },
    {
      // with no step core still marks blocks read in swapped order
      graph: steps.length > 0 ? read : transformedGraph(read, spec),
      holder: new Map(read.nodes.map(n => [n.id, n.id])),
    },
  )
}

// The spec with its `type` step `step`, or none where `step` is undefined,
// placed in core's order among the steps it states
export function withStep(
  s: GraphSpec,
  type: TransformStep['type'],
  step: TransformStep | undefined,
): GraphSpec {
  const rest = (s.transform ?? []).filter(t => t.type !== type)
  const later = rest.findIndex(
    t => TRANSFORM_STEPS.indexOf(t.type) > TRANSFORM_STEPS.indexOf(type),
  )
  const steps = step
    ? rest.toSpliced(later < 0 ? rest.length : later, 0, step)
    : rest
  return { ...s, transform: steps.length ? steps : undefined }
}

export const stepOf = <T extends TransformStep['type']>(
  s: GraphSpec,
  type: T,
) => s.transform?.find((t): t is TransformStep & { type: T } => t.type === type)
