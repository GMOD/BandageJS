import { readGraphSpec } from '@jbrowse/bandage-core'
import { expect, test } from '@playwright/test'

import { HPRC, HPRC_WALKS } from '../../src/gbz'
import { gbzData, gbzOfData } from '../../src/query'

import type { GbzSource } from '../../src/gbz'

const roundTrip = (src: GbzSource) => gbzOfData(gbzData(src))

test('a gbz-base cut states its database, index, reference and haplotypes', () => {
  const src = {
    db: 'https://example.org/graph.gbz.db',
    index: 'https://example.org/graph.index.db',
    region: 'chr1:100-200',
    referenceSample: 'CHM13',
    haplotypes: ['HG002', 'HG00097'],
  }
  expect(gbzData(src)).toEqual({
    url: src.db,
    index: src.index,
    format: { type: 'gbz' },
    region: 'chr1:99-200',
    reference: 'CHM13',
    haplotypes: ['HG002', 'HG00097'],
  })
  expect(roundTrip(src)).toEqual(src)
})

test('the HPRC database is stated by its url, as any other', () => {
  const src = { ...HPRC, region: 'chr6:160,614,798-160,647,758' }
  expect(gbzData(src).url).toBe(HPRC.db)
  expect(roundTrip(src)).toEqual(src)
})

test('a walk file cut is stated as walks by its url', () => {
  const src = { db: HPRC_WALKS, region: 'chr1:100-200' }
  expect(gbzData(src)).toEqual({
    url: HPRC_WALKS,
    format: { type: 'walks' },
    region: 'chr1:99-200',
  })
  expect(roundTrip(src)).toEqual(src)
})

test('a typed region is 0-based and half-open in the spec, and typed again out of it', () => {
  const src = { db: HPRC_WALKS, region: 'chr6:160,614,798-160,647,758' }
  const data = gbzData(src)
  expect(data.region).toBe('chr6:160614797-160647758')
  expect(gbzOfData(data)).toEqual(src)
  expect(
    gbzOfData({ url: HPRC_WALKS, region: 'chr6:160614797-160647758' }),
  ).toEqual(src)
})

test('a spec region that ends at or before it starts names no cut', () => {
  expect(gbzOfData({ url: HPRC_WALKS, region: 'chr6:100-100' })).toBeUndefined()
})

test('a cut states links between only where it was asked for them', () => {
  const src = {
    db: HPRC_WALKS,
    region: 'chr6:160,614,798-160,647,758',
    haplotypes: ['HG00133'],
  }
  expect(gbzData(src).links).toBeUndefined()
  expect(gbzData({ ...src, links: 'walked' }).links).toBeUndefined()
  expect(roundTrip({ ...src, links: 'between' })).toEqual({
    ...src,
    links: 'between',
  })
})

test('a walk file cut keeps the abridged walks it reads in full', () => {
  const src = {
    db: HPRC_WALKS,
    region: 'chr6:160,614,798-160,647,758',
    haplotypes: ['HG00133'],
    unabridged: ['HG00133#1#CM090050.1', 'HG00133#2#CM090065.1'],
  }
  expect(roundTrip(src)).toEqual(src)
})

test("a cut's data is a spec core reads whole", () => {
  const data = gbzData({
    db: HPRC_WALKS,
    region: 'chr1:100-200',
    referenceSample: 'GRCh38',
    haplotypes: ['HG00133'],
    unabridged: ['HG00133#1#CM090050.1'],
    links: 'between',
  })
  expect(readGraphSpec({ data })).toEqual({ spec: { data } })
})

test('data without both a url and a region, or naming a GFA, names no cut', () => {
  expect(gbzOfData({ url: HPRC_WALKS })).toBeUndefined()
  expect(gbzOfData({ region: 'chr1:0-2' })).toBeUndefined()
  expect(
    gbzOfData({
      url: 'examples/a.gfa',
      region: 'chr1:0-2',
      format: { type: 'gfa' },
    }),
  ).toBeUndefined()
})
