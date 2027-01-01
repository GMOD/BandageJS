import { expect, test } from '@playwright/test'

import {
  clearInteraction,
  forgetSearch,
  facetOf,
  followSpec,
  keyMovesFit,
  layoutFit,
  layoutOf,
  shown,
  spec,
  state,
} from '../../src/state'

test('a graph opened or a bubble popped selects no node', () => {
  state.selectedNode = 'n1'
  clearInteraction()
  expect(state.selectedNode).toBeNull()
})

test('another graph opened forgets the gene the location box framed, and a cut of the same database keeps it', () => {
  state.searchedGene = 'LPA'
  forgetSearch(true)
  expect(state.searchedGene).toBe('LPA')
  forgetSearch(false)
  expect(state.searchedGene).toBeNull()
})

test('the spec is read with its defaults filled and nothing kept beside it', () => {
  const was = spec()
  followSpec({})
  expect(layoutOf()).toMatchObject({ mode: 'force' })
  expect(layoutOf().engine).toBeUndefined()
  expect(shown('genes')).toBe(true)
  expect(shown('ends')).toBe(true)
  expect(facetOf()).toMatchObject({ field: '' })
  followSpec({
    layout: { engine: 'stress', spacing: 2 },
    genes: { show: false },
    ends: { show: false },
    facet: { field: 'sample', columns: 2 },
  })
  expect(layoutOf()).toMatchObject({
    mode: 'force',
    engine: 'stress',
    spacing: 2,
  })
  expect([shown('genes'), shown('ends')]).toEqual([false, false])
  expect(facetOf()).toMatchObject({ field: 'sample', columns: 2 })
  followSpec(was)
})

test('the fit and a force layout take the pane less the key column', () => {
  const was = {
    width: state.width,
    height: state.height,
    legendSize: state.legendSize,
  }
  Object.assign(state, {
    width: 900,
    height: 640,
    legendSize: { width: 0, height: 0 },
  })
  expect(layoutFit()).toEqual({ width: 900, height: 640 })
  state.legendSize = { width: 150, height: 300 }
  expect(layoutFit()).toEqual({ width: 900 - 150 - 2 * 6, height: 640 })
  Object.assign(state, was)
})

// chrM:8,000-8,300 once drew a skip at one fit and counted it at the next,
// and a key column that followed the key re-fitted until the stack overflowed
test('a key drawn after a fit moves the fit only when it grew, and only while the view is fitted', () => {
  const was = {
    width: state.width,
    height: state.height,
    legendSize: state.legendSize,
    owner: state.owner,
  }
  Object.assign(state, {
    width: 900,
    height: 640,
    legendSize: { width: 150, height: 300 },
    owner: 'fit',
  })
  const room = layoutFit().width
  state.legendSize = { width: 120, height: 300 }
  expect(keyMovesFit(room)).toBe(false)
  state.legendSize = { width: 180, height: 300 }
  expect(keyMovesFit(room)).toBe(true)
  state.owner = 'user'
  expect(keyMovesFit(room)).toBe(false)
  Object.assign(state, was)
})
