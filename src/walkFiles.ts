import {
  CUT_PRESETS,
  RegionTooLargeError,
  WalkFile,
  abridgedWalks,
  panSNMatchesPrefix,
} from '@gmod/gfa-tabix'
import { parseRegion } from '@jbrowse/bandage-core'
import { GBZ_CUT_DEFAULTS } from '@jbrowse/bandage-core/gbzWindow'

import type { WalkLinks } from './gbz'
import type { Unabridged } from '@gmod/gfa-tabix'

// A `gfa-to-tabix --walks` file, `<prefix>.<ref>.walks.gz` with its directory
// `.walks.gz.idx` beside it, read by range requests and cut by
// @gmod/gfa-tabix, the reader the JBrowse graph plugin uses.
// `gbz.ts` imports this module on first use, so the walk reader stays out of
// the page's first download.

export type WalkFiles = WalkFile

export const openWalkFiles = (url: string) => new WalkFile({ walksUrl: url })

export interface WalkCutSource {
  region: string
  haplotypes?: string[]
  referenceSample?: string
  context?: number
  // the abridged walks to read in full, every one that fits by default
  unabridged?: Unabridged
  // walks to read in full where that keeps the cut under its budgets
  lifted?: string[]
  nodeLimit?: number
  links?: WalkLinks
}

export const walkCutOptions = (src: WalkCutSource) => ({
  ...CUT_PRESETS.browser,
  haplotypes: src.haplotypes,
  referenceSample: src.referenceSample,
  context: src.context ?? CUT_PRESETS.browser.context,
  nodeLimit: src.nodeLimit ?? GBZ_CUT_DEFAULTS.limit,
  links: src.links,
})

async function cutReading(
  walks: WalkFiles,
  src: WalkCutSource,
  inFull: { unabridged: Unabridged; expand: string[] },
  signal?: AbortSignal,
) {
  const region = parseRegion(src.region)
  const { tables, sample } = await walks.getGraphForRange(
    region.refName,
    region.start,
    region.end,
    { ...walkCutOptions(src), ...inFull, signal },
  )
  return { gfa: tables, region, sample }
}

/**
 * A window of a walk file set as graph tables, cut by the browser's rules:
 * the reference sample's path over the region with `context` bp either
 * side, and the walks of the haplotypes asked for, every one when none are.
 * It lists the links those walks take, or with `links: 'between'` the links
 * any haplotype of the file takes between their nodes.
 * It reads in full the abridged walks `unabridged` states, every one that
 * fits by default, and the lifted walks. Where reading those it names takes
 * the cut over a budget, it cuts again with none read in full, and `tooLarge`
 * names those left abridged.
 */
export async function cutWalksRegion(
  walks: WalkFiles,
  src: WalkCutSource,
  signal?: AbortSignal,
) {
  const unabridged = src.unabridged ?? 'auto'
  const lifted = src.lifted ?? []
  const asked = [
    ...lifted,
    ...(typeof unabridged === 'object' ? unabridged : []),
  ]
  try {
    const cut = await cutReading(
      walks,
      src,
      { unabridged, expand: lifted },
      signal,
    )
    return { ...cut, tooLarge: [] as string[] }
  } catch (e) {
    if (
      !(e instanceof RegionTooLargeError) ||
      (unabridged !== true && asked.length === 0)
    ) {
      throw e
    }
  }
  const cut = await cutReading(
    walks,
    src,
    { unabridged: false, expand: [] },
    signal,
  )
  return {
    ...cut,
    tooLarge: abridgedWalks(cut.gfa)
      .map(walk => walk.name)
      .filter(
        name =>
          unabridged === true ||
          asked.some(prefix => panSNMatchesPrefix(name, prefix)),
      ),
  }
}
