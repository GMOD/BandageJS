import { loadGraph, passBars, resolveGraphSpec } from '@jbrowse/bandage-core'
import { expect, test } from '@playwright/test'

import { memo, walkView } from '../../src/derived'

import type { FacetSetting, Graph, WalkSpec } from '@jbrowse/bandage-core'

test('memo recomputes only when a key changes identity', () => {
  let calls = 0
  const f = memo((a: object, n: number) => {
    calls++
    return { a, n }
  })
  const key = {}
  const first = f(key, 1)
  expect(f(key, 1)).toBe(first)
  expect(calls).toBe(1)
  expect(f({}, 1)).not.toBe(first)
  expect(f({}, 1)).not.toBe(first)
  expect(calls).toBe(3)
  f(key, 2)
  expect(calls).toBe(4)
})

const WALKS = [
  'S\tv1\tAAAA',
  'S\tv2\tCC',
  'S\tv3\tGGG',
  'S\ta1\tTTTTTT',
  'L\tv1\t+\tv2\t+\t0M',
  'L\tv2\t+\tv3\t+\t0M',
  'L\tv1\t+\ta1\t+\t0M',
  'L\ta1\t+\tv3\t+\t0M',
  'W\tref\t0\tchr\t0\t9\t>v1>v2>v3',
  'W\talt\t1\tchr\t0\t13\t>v1>a1>v3',
].join('\n')

// The walks lifted, as the page lifts them: the drawn spec states them and
// core resolves their colours across the list
function lifted(
  graph: Graph,
  walks: WalkSpec[],
  facet: FacetSetting['field'] = '',
  tubeMap = false,
) {
  const drawn = { walks }
  return walkView(
    graph,
    resolveGraphSpec(drawn, graph).spec,
    drawn,
    tubeMap,
    facet,
    new Map(),
  )
}

test('walkView lifts walks as lanes, and side by side a lift of each alone', () => {
  const graph = loadGraph(WALKS, 'walks', { referencePath: 'ref' })
  const layers = [{ name: 'ref#0#chr' }, { name: 'alt#1#chr' }]
  const lanes = lifted(graph, layers)
  expect(lanes.lift!.walks.map(w => w.encoding.field)).toEqual(['walk', 'walk'])
  expect(lanes.panels).toBeUndefined()
  const facets = lifted(graph, layers, 'walk')
  expect(
    facets.panels!.map(p => [p.walks[0]!.name, p.walks[0]!.encoding]),
  ).toEqual([
    ['ref#0#chr', { field: 'progress', scheme: 'red' }],
    ['alt#1#chr', { field: 'progress', scheme: 'red' }],
  ])
  expect(lifted(graph, [{ name: 'alt#1#chr' }], 'walk').panels).toBeUndefined()
  expect(lifted(graph, layers, 'walk', true)).toEqual({
    lift: undefined,
    panels: undefined,
  })
})

// hap steps the repeat r twice, so a lift by pass threads it in two colours
const REPEAT = [
  'S\ts1\t*\tLN:i:1000',
  'S\ts2\t*\tLN:i:500',
  'S\tr\t*\tLN:i:200',
  'S\tu\t*\tLN:i:3000',
  'S\ts5\t*\tLN:i:1000',
  'L\ts1\t+\ts2\t+\t0M',
  'L\ts2\t+\tr\t+\t0M',
  'L\tr\t+\tr\t+\t0M',
  'L\tr\t+\tu\t+\t0M',
  'L\tu\t+\ts5\t+\t0M',
  'P\tref#0#chr1\ts1+,s2+,r+,u+,s5+\t*',
  'P\thap#1#ctg\ts1+,s2+,r+,r+,u+,s5+\t*',
].join('\n')

test('a walk lifted by pass has a pass bar', () => {
  const view = lifted(loadGraph(REPEAT, 'repeat'), [
    { name: 'hap#1#ctg', encoding: { color: { field: 'pass' } } },
  ])
  expect(passBars(view.lift).map(bar => bar.walk)).toEqual(['hap#1#ctg'])
})
