import { expect, test } from '@playwright/test'

import {
  formatView,
  parseView,
  readAddress,
  retiredNote,
  retiredQuery,
} from '../../src/address'

const hashOf = (entries: Record<string, string>) =>
  `#${new URLSearchParams(entries)}`

test('an address reads its spec whole, with the view and node beside it', () => {
  const spec = {
    data: { url: 'examples/hprc_kiv2.gfa', format: { type: 'gfa' as const } },
    layout: { mode: 'ordered' as const },
    nodes: { encoding: { color: { field: 'depth' as const } } },
  }
  expect(
    readAddress(
      hashOf({ spec: JSON.stringify(spec), view: '1,2,3', node: 's12' }),
    ),
  ).toEqual({
    spec,
    view: { x: 1, y: 2, scale: 3 },
    node: 's12',
    problems: [],
  })
})

test('an address without a spec asks nothing', () => {
  expect(readAddress('')).toEqual({
    spec: undefined,
    view: undefined,
    node: undefined,
    problems: [],
  })
})

test('a spec core refuses is not read, and each problem is named', () => {
  const bad = readAddress(
    hashOf({ spec: JSON.stringify({ colorScheme: 'depth' }) }),
  )
  expect(bad.spec).toBeUndefined()
  expect(bad.problems.join(' ')).toContain('colorScheme')
  expect(readAddress(hashOf({ spec: '{nope' })).problems).toEqual([
    'spec: not JSON',
  ])
})

test('an older link names the spec path each of its settings became', () => {
  expect(
    retiredQuery(
      '?gfa=examples/a.gfa&loc=chr6:1-100&haps=HG00097&layout=ordered&walk=a&walk=b&bubbles=1&bars=1&color=depth&width=uniform&thickness=10&smallsites=1&lineends=stop&columns=2&along=a&hub=h.json&nonsense=1',
    ),
  ).toEqual([
    { param: 'gfa', path: 'data.url' },
    { param: 'loc', path: 'data.region' },
    { param: 'haps', path: 'data.haplotypes' },
    { param: 'layout', path: 'layout.mode' },
    { param: 'walk', path: 'walks[].name' },
    { param: 'bubbles', path: 'bubbles.show' },
    { param: 'bars', path: 'rows.show' },
    { param: 'color', path: 'nodes.encoding.color' },
    { param: 'width', path: 'nodes.encoding.strokeWidth' },
    { param: 'thickness', path: 'nodes.encoding.strokeWidth' },
    { param: 'smallsites', path: 'sites.small.show' },
    { param: 'lineends', path: 'ends.show' },
    { param: 'columns', path: 'facet.columns' },
    { param: 'along', path: 'layout.along' },
    { param: 'hub', path: 'genes.data.hubs' },
  ])
  expect(retiredQuery('?nonsense=1')).toEqual([])
  expect(retiredQuery('')).toBeUndefined()
})

test('the note on an older link says what each setting it names became', () => {
  const note = retiredNote(retiredQuery('?gfa=a.gfa&layout=ordered') ?? [])
  expect(note).toContain('older BandageJS')
  expect(note).toContain('gfa is now data.url, layout is now layout.mode')
  expect(retiredNote([])).not.toContain('is now')
})

test('a view goes into a link short and comes back as it went', () => {
  const view = { x: 1234.56789, y: -0.000123456789, scale: 2.5 }
  expect(formatView(view)).toBe('1234.57,-0.000123457,2.5')
  expect(parseView(formatView(view))).toEqual({
    x: 1234.57,
    y: -0.000123457,
    scale: 2.5,
  })
})

test('a view that is not three finite numbers with a positive zoom is ignored', () => {
  expect(parseView(null)).toBeUndefined()
  expect(parseView('')).toBeUndefined()
  expect(parseView('1,2')).toBeUndefined()
  expect(parseView('1,2,0')).toBeUndefined()
  expect(parseView('1,2,-3')).toBeUndefined()
  expect(parseView('a,2,3')).toBeUndefined()
  expect(parseView('1,2,3')).toEqual({ x: 1, y: 2, scale: 3 })
})
