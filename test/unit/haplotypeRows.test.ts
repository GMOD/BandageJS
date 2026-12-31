import {
  loadGraph,
  statedSpec,
  walkRows,
  withDefaults,
} from '@jbrowse/bandage-core'
import { expect, test } from '@playwright/test'

import { haplotypeRowsOf } from '../../src/derived'
import { withMode, withShown } from '../../src/settings'

// Haplotypes that take node 2, 3 or neither, longest first where unsorted
const graphOf = (haplotypes: string[]) =>
  loadGraph(
    [
      'H\tVN:Z:1.1',
      'S\t1\t*\tLN:i:1000',
      'S\t2\t*\tLN:i:1000',
      'S\t3\t*\tLN:i:1500',
      'S\t4\t*\tLN:i:1000',
      'W\tREF\t0\tchr\t0\t3000\t>1>2>4',
      ...haplotypes.map((walk, i) => `W\tS${i}\t1\tc\t0\t3000\t${walk}`),
    ].join('\n'),
    'g',
    { referencePath: 'REF#0#chr' },
  )

const MIXED = graphOf(['>1>3>4', '>1>2>4', '>1>3>4'])
const JOINED = { sort: 'shared', ribbons: { show: true } } as const
const PICKED = { ...JOINED, align: 'shared' } as const
const labels = (rows: Parameters<typeof haplotypeRowsOf>[2], graph = MIXED) =>
  haplotypeRowsOf(graph, undefined, rows)?.bars.rows.map(r => r.label)

test('rows take the shared order where the spec asks for it, and their own where not', () => {
  expect(labels(JOINED)).toEqual(['S1#1', 'S0#1', 'S2#1'])
  expect(labels({ ribbons: { show: true } })).toEqual(
    walkRows(MIXED)?.rows.map(r => r.label),
  )
})

const links = (rows: Parameters<typeof haplotypeRowsOf>[2], count: number) =>
  haplotypeRowsOf(
    graphOf(Array.from({ length: count }, () => '>1>2>4')),
    undefined,
    rows,
  )

test('ribbons are drawn where the spec shows them, between up to 24 rows', () => {
  expect(links(JOINED, 23)).toMatchObject({ joined: true })
  expect(links(JOINED, 23)?.links).toHaveLength(23)
  expect(links(JOINED, 24)?.joined).toBe(false)
  expect(links({ sort: 'shared' }, 23)?.links).toBeUndefined()
  expect(links(withDefaults({}).rows ?? {}, 23)?.links).toBeUndefined()
})

test('rows line up without ribbons where there are too many to join', () => {
  const rows = links({ ...PICKED, ribbons: { show: false } }, 30)
  expect(rows?.joined).toBe(false)
  expect(rows?.shifts).toEqual(Array.from({ length: 31 }, () => 0))
  expect(links(JOINED, 23)?.shifts).toBeUndefined()
})

test('the same settings in a new object compare no rows again', () => {
  expect(haplotypeRowsOf(MIXED, undefined, { ...PICKED })).toBe(
    haplotypeRowsOf(MIXED, undefined, { ...PICKED }),
  )
})

test('past 50 rows the order is left as it is', () => {
  const many = graphOf(
    Array.from({ length: 60 }, (_, i) => (i % 2 ? '>1>2>4' : '>1>3>4')),
  )
  expect(labels(JOINED, many)).toEqual(walkRows(many)?.rows.map(r => r.label))
})

test('haplotype rows state their order and ribbons, and another layout neither', () => {
  const picked = withMode({ rows: { kept: ['HG1'] } }, 'walkrows')
  expect(statedSpec(picked).rows).toEqual({ kept: ['HG1'], ...PICKED })
  expect(statedSpec(withShown(picked, 'rows.ribbons', false)).rows).toEqual({
    kept: ['HG1'],
    sort: 'shared',
    align: 'shared',
  })
  expect(statedSpec(withShown(picked, 'rows.align', false)).rows).toEqual({
    kept: ['HG1'],
    ...JOINED,
  })
  expect(statedSpec(withMode(picked, 'ordered')).rows).toEqual({
    kept: ['HG1'],
  })
  expect(statedSpec(withMode({}, 'ordered')).rows).toBeUndefined()
})
