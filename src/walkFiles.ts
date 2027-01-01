import { CUT_PRESETS, RegionTooLargeError, WalkFile } from '@gmod/gfa-tabix'
import {
  foldedWalks,
  panSNSample,
  parseRegion,
  regionTooLargeText,
} from '@jbrowse/bandage-core'
import { GBZ_CUT_DEFAULTS } from '@jbrowse/bandage-core/gbzWindow'

import { RegionTooLarge } from './gbz'
import { readInFull } from './hollow'

import type { WalkLinks } from './gbz'
import type { Unabridged } from '@gmod/gfa-tabix'
import type { GraphSpec } from '@jbrowse/bandage-core'

// A `gfa-to-tabix --walks` file, `<prefix>.<ref>.walks.gz` with its directory
// `.walks.gz.idx` beside it, read by range requests and cut by
// @gmod/gfa-tabix, the reader the JBrowse graph plugin uses.
// `gbz.ts` imports this module on first use, so the walk reader stays out of
// the page's first download.

export type WalkFiles = WalkFile

// A walk file whose runs are read under the limits its cuts are, as the JBrowse
// graph plugin reads them: megabases of every haplotype fit, and a chromosome
// is refused before it is fetched
class PageWalkFile extends WalkFile {
  override getRunsForRange(
    ...[refName, start, end, opts]: Parameters<WalkFile['getRunsForRange']>
  ) {
    const { byteBudget, departureByteBudget, stepBudget } = CUT_PRESETS.browser
    return super.getRunsForRange(refName, start, end, {
      ...opts,
      byteBudget,
      departureByteBudget,
      stepBudget,
    })
  }
}

export const openWalkFiles = (url: string): WalkFile =>
  new PageWalkFile({ walksUrl: url })

export interface WalkCutSource {
  region: string
  haplotypes?: string[]
  referenceSample?: string
  context?: number
  // the walks to read in full: as many as fit by default
  unabridged?: Unabridged
  // walks lifted on screen, read in full for this cut beside those named
  lifted?: string[]
  nodeLimit?: number
  links?: WalkLinks
}

// The reader's limits for a cut drawn with at most `drawn` nodes and hollow
// marks together: it reads fewer haplotypes in full to keep to them, and
// still returns a cut that is over them with none read in full
const drawLimits = (drawn: number) => ({ unabridgedNodeLimit: drawn })

export const walkCutOptions = (src: WalkCutSource) => ({
  ...CUT_PRESETS.browser,
  ...drawLimits(src.nodeLimit ?? GBZ_CUT_DEFAULTS.limit),
  haplotypes: src.haplotypes,
  referenceSample: src.referenceSample,
  context: src.context ?? CUT_PRESETS.browser.context,
  links: src.links,
  unabridged: readInFull(src.unabridged, src.lifted),
})

// A cut refused for its size says what this page can do about it
export const inPageWords = (e: unknown) =>
  e instanceof RegionTooLargeError
    ? new RegionTooLarge(regionTooLargeText(e, 'panbandage'), { cause: e })
    : e

/**
 * A window of a walk file set as graph tables, cut by the browser's rules:
 * the reference sample's path over the region with `context` bp either
 * side, and the walks of the haplotypes asked for, every one when none are.
 * It lists the links those walks take, or with `links: 'between'` the links
 * any haplotype of the file takes between their nodes.
 * `abridged` states what the cut left hollow, and which of the walks asked
 * for in full it missed.
 */
export async function cutWalksRegion(
  walks: WalkFiles,
  src: WalkCutSource,
  signal?: AbortSignal,
) {
  const region = parseRegion(src.region)
  const { tables, sample, abridged } = await walks.getGraphForRange(
    region.refName,
    region.start,
    region.end,
    { ...walkCutOptions(src), signal },
  )
  return { gfa: tables, region, sample, abridged }
}

// The reference a fold is read along: unstated where it is the file's only one,
// since core folds along no other
async function foldReference(walks: WalkFiles, sample: string | undefined) {
  const { references } = await walks.getHeader()
  return references.length === 1 && references[0] === sample
    ? undefined
    : sample
}

// Whether a window whose cut was refused can be folded as its walks are read,
// whatever draws it. One refused for its bytes can't, which both have to fetch
export const foldsAsRead = async (
  walks: WalkFiles,
  src: WalkCutSource,
  { cause }: Error,
) =>
  !(cause instanceof RegionTooLargeError && cause.bytes !== undefined) &&
  src.links !== 'between' &&
  (await foldReference(walks, src.referenceSample)) === undefined

/**
 * A window folded to threads as its walks are read, as `drawn` folds it, which
 * takes a few dozen nodes of a window whose cut is past this page's limits.
 * Undefined where `drawn` does not fold it, or draws what such a fold lacks:
 * walk rows, a tube map, another transform or another path to draw along.
 */
export async function foldWalksRegion(
  walks: WalkFiles,
  src: WalkCutSource,
  drawn: GraphSpec,
) {
  const read = await foldedWalks(walks, {
    ...drawn,
    data: {
      region: src.region,
      haplotypes: src.haplotypes,
      reference: await foldReference(walks, src.referenceSample),
      context: src.context,
      unabridged: readInFull(src.unabridged, src.lifted),
      links: src.links === 'between' ? src.links : undefined,
    },
  })
  return (
    read && {
      gfa: read.source,
      region: parseRegion(src.region),
      sample: panSNSample(read.abridged.region.refName),
      abridged: read.abridged,
    }
  )
}
