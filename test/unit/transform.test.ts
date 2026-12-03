import { readFileSync } from 'node:fs'

import { loadGraph, transformedGraph } from '@jbrowse/bandage-core'
import { expect, test } from '@playwright/test'

import { stepOf, transformed, withStep } from '../../src/transform'

const ecoli = () =>
  loadGraph(
    readFileSync(
      new URL('../../examples/ecoli_pggb_subgraph.gfa', import.meta.url),
      'utf8',
    ),
    'ecoli',
  )

test('a step switched on takes its place in the order fold, merge, unstrand, and off leaves the rest as stated', () => {
  const unstranded = withStep({}, 'unstrand', { type: 'unstrand' })
  const both = withStep(unstranded, 'merge', { type: 'merge' })
  expect(both.transform).toEqual([{ type: 'merge' }, { type: 'unstrand' }])
  const folded = withStep(both, 'fold', { type: 'fold', threshold: 10 })
  expect(folded.transform?.map(t => t.type)).toEqual([
    'fold',
    'merge',
    'unstrand',
  ])
  expect(stepOf(folded, 'fold')?.threshold).toBe(10)
  expect(withStep(both, 'merge', undefined).transform).toEqual([
    { type: 'unstrand' },
  ])
  expect(withStep(unstranded, 'unstrand', undefined).transform).toBeUndefined()
})

test("the graph transformed is core's, and each node read is drawn by itself or the chain merged from it", () => {
  const read = ecoli()
  const spec = {
    transform: [{ type: 'merge' as const }, { type: 'unstrand' as const }],
  }
  const { graph, holder } = transformed(read, spec)
  const core = transformedGraph(read, spec)
  expect(graph.nodes).toEqual(core.nodes)
  expect(graph.edges).toEqual(core.edges)
  const drawn = new Set(graph.nodes.map(n => n.id))
  expect(read.nodes.every(n => drawn.has(holder.get(n.id) ?? ''))).toBe(true)
  expect(read.nodes.filter(n => holder.get(n.id) !== n.id)).toHaveLength(
    read.nodes.length - graph.nodes.length,
  )
})

test('a spec with no transform draws the graph read, each node by itself', () => {
  const read = ecoli()
  const { graph, holder } = transformed(read, {})
  expect(graph).toBe(read)
  expect(read.nodes.every(n => holder.get(n.id) === n.id)).toBe(true)
})
