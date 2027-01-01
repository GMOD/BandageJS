import {
  graphBubbles,
  heldNodes,
  loadGraph,
  stripMarks,
  walkRows,
} from '@jbrowse/bandage-core'
import { expect, test } from '@playwright/test'

import { rowInksOf } from '../../src/derived'
import {
  drawnFor,
  facts,
  followSpec,
  pickedOn,
  showTransformed,
  spec,
  state,
  stripRows,
  stripRowsWanted,
  walks,
} from '../../src/state'
import { transformed } from '../../src/transform'
import { FOLDED_WALKS } from '../foldedWalks'

const read = () =>
  loadGraph(FOLDED_WALKS, 'folded', { referencePath: 'GRCh38#0#chr6' })

test('walk rows under a graph folded to threads give each haplotype its row and whole length', () => {
  const was = spec()
  state.read = read()
  state.graph = state.read
  followSpec({
    layout: { mode: 'force' },
    rows: { show: true },
    transform: [{ type: 'fold', threshold: 100 }],
  })
  showTransformed()
  expect(state.graph.threadFold).toBeDefined()
  const rows = [
    ['HG1#1', 13900],
    ['HG2#1', 10000],
    ['HG3#1', 10000],
  ]
  expect(stripRows()?.rows.map(r => [r.label, r.bp])).toEqual(rows)
  expect(stripRowsWanted()?.rows.map(r => [r.label, r.bp])).toEqual(rows)
  state.read = undefined
  state.graph = undefined
  followSpec(was)
})

test('the walk rows layout, which draws no nodes to fold, keeps every haplotype under a spec that folds', () => {
  const was = spec()
  state.read = read()
  state.graph = state.read
  followSpec({
    layout: { mode: 'walkrows' },
    transform: [{ type: 'fold', threshold: 100 }],
  })
  showTransformed()
  expect(walkRows(state.graph)?.rows.map(r => [r.label, r.bp])).toEqual([
    ['HG1#1', 13900],
    ['HG2#1', 10000],
    ['HG3#1', 10000],
  ])
  state.read = undefined
  state.graph = undefined
  followSpec(was)
})

test('a folded node ticks the stretch of each row it stands for', () => {
  const graph = read()
  const bars = walkRows(graph)!
  const rows = [bars.reference, ...bars.rows]
  const { holder } = transformed(graph, {
    transform: [{ type: 'fold', threshold: 100 }],
  })
  const drawn = holder.get('r7+')!
  expect(drawn).not.toBe('r7+')
  const marks = stripMarks(graph, rows, heldNodes(graph, holder).get(drawn)!)
  expect(marks.map(m => m.row)).toEqual(rows.map(r => r.name))
  expect(marks.filter(m => m.row.startsWith('HG3'))).toEqual([
    { row: 'HG3#1#c3', start: 5000, bp: 5000 },
  ])
})

test('a haplotype highlighted on a graph folded to threads lights the thread it shares, and its own row', () => {
  const was = spec()
  state.read = read()
  state.graph = state.read
  followSpec({
    layout: { mode: 'force' },
    rows: { show: true },
    transform: [{ type: 'fold', threshold: 100 }],
  })
  showTransformed()
  const thread = state.graph.paths!.find(p => p.members?.includes('HG3#1#c3'))!
  expect(thread.members).toContain('HG2#1#c2')
  expect(thread.name).not.toBe('HG3#1#c3')
  state.walkLayers = [{ walk: 'HG3#1#c3' }]
  const view = walks()
  expect(view.lift?.walks.map(w => [w.name, w.picked])).toEqual([
    [thread.name, ['HG3#1#c3']],
  ])
  expect(rowInksOf(view).map(ink => ink.walk)).toEqual(['HG3#1#c3'])
  expect(pickedOn(thread.name)).toEqual(['HG3#1#c3'])
  // and in a bubble popped out of it, whose graph states no fold
  const { threadFold: _fold, ...popped } = state.graph
  const bubble = graphBubbles(state.graph)[0]!
  state.stack.push({
    graph: state.graph,
    mode: 'force',
    engine: 'stress',
    bubble,
  })
  state.graph = popped
  expect(walks().lift?.walks.map(w => w.picked)).toEqual([['HG3#1#c3']])
  expect(facts().walkLabels.has('HG3#1#c3')).toBe(true)
  expect(drawnFor().walks).toMatchObject([{ name: thread.name, label: 'HG3' }])
  state.stack = []
  state.walkLayers = []
  state.read = undefined
  state.graph = undefined
  followSpec(was)
})
