import { graphBubbles, loadGraph } from '@jbrowse/bandage-core'
import { expect, test } from '@playwright/test'

import {
  drawnFor,
  facts,
  followSpec,
  pickedOn,
  showTransformed,
  spec,
  state,
  walks,
} from '../../src/state'
import { FOLDED_WALKS } from '../foldedWalks'

const read = () =>
  loadGraph(FOLDED_WALKS, 'folded', { referencePath: 'GRCh38#0#chr6' })

test('a haplotype highlighted on a graph folded to threads lights the thread it shares', () => {
  const was = spec()
  state.read = read()
  state.graph = state.read
  followSpec({
    layout: { mode: 'force' },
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
