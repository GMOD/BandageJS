import { unabridgedOf } from '@jbrowse/bandage-core'

import { isWalksUrl } from './gbz'
import { coreRegion, parseRegion, typedRegion } from './region'

import type { GbzSource } from './gbz'
import type { GraphData } from '@jbrowse/bandage-core'

// A cut as the spec's `data` and back: a walk file or a gbz-base database by
// its url, the region 0-based and half-open as core reads it, the reference
// sample, the haplotypes, the abridged walks read in full, and whether the cut
// lists the links any haplotype takes between its nodes
export const gbzData = (src: GbzSource): GraphData => ({
  url: src.db,
  ...(src.index ? { index: src.index } : {}),
  format: { type: isWalksUrl(src.db) ? 'walks' : 'gbz' },
  region: coreRegion(parseRegion(src.region)),
  ...(src.referenceSample ? { reference: src.referenceSample } : {}),
  ...(src.haplotypes?.length ? { haplotypes: src.haplotypes } : {}),
  ...(src.unabridged === undefined ? {} : { unabridged: src.unabridged }),
  ...(src.links === 'between' ? { links: src.links } : {}),
})

export function gbzOfData(data: GraphData): GbzSource | undefined {
  const { url } = data
  const region = data.region && typedRegion(data.region)
  return url && region && data.format?.type !== 'gfa'
    ? {
        db: url,
        region,
        ...(data.index ? { index: data.index } : {}),
        ...(data.reference ? { referenceSample: data.reference } : {}),
        ...(data.haplotypes ? { haplotypes: [...data.haplotypes] } : {}),
        ...(data.unabridged === undefined
          ? {}
          : { unabridged: unabridgedOf(data) }),
        ...(data.links ? { links: data.links } : {}),
      }
    : undefined
}
