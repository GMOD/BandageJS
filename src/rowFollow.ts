import { walkRowShifts } from '@jbrowse/bandage-core'

import { axis, current, state } from './state'

import type { WalkRowShifts } from '@jbrowse/bandage-core'

// Haplotype rows slide to line up what is on screen once the view rests. The
// row whose bar was last dragged or zoomed on leads: it stays where it is on screen and the
// others go to it. The reference's shift is always 0, so a lead that moves the
// reference moves the view by as much and x stays the reference's bp.

const SLIDE_MS = 300

interface Slide {
  // the shifts of the fitted view, which a new set of rows starts from
  whole: WalkRowShifts
  shifts: WalkRowShifts
  from: WalkRowShifts
  startMs: number
}

let slide: Slide | undefined
let lead = 0

const stillMotion = matchMedia('(prefers-reduced-motion: reduce)')

function currentSlide() {
  const whole = current().rowShifts
  if (whole) {
    if (
      !slide ||
      slide.whole !== whole ||
      (state.owner === 'fit' && slide.shifts !== whole)
    ) {
      slide = { whole, shifts: whole, from: whole, startMs: 0 }
      lead = 0
    }
  } else {
    slide = undefined
  }
  return slide
}

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2

/** How far each row is slid, or on its way to, none where rows are not aligned */
export const rowShifts = () => currentSlide()?.shifts

/** How far short of its place each row still is in bp, while they slide */
export function slidingShort() {
  const s = currentSlide()
  const t = s ? (performance.now() - s.startMs) / SLIDE_MS : 1
  return s && t < 1
    ? s.shifts.map((to, row) => ((s.from[row] ?? to) - to) * (1 - easeInOut(t)))
    : undefined
}

/** Puts the rows back where the fitted view has them */
export function restRows() {
  slide = undefined
  lead = 0
}

/** Makes `row` the one the others go to, the reference's 0 */
export function setLeadRow(row: number) {
  if (currentSlide()) {
    lead = row
  }
}

/** The row the others go to, none where rows are not aligned */
export const leadRow = () => (currentSlide() ? lead : undefined)

/** Where the rows are slid to and by which, as a link states it */
export function slideText() {
  const s = currentSlide()
  return s && state.owner === 'user' && (lead > 0 || s.shifts !== s.whole)
    ? [lead, ...s.shifts.map(Math.round)].join(',')
    : ''
}

/** Slides the rows as a link states, where it was made on as many rows */
export function askSlide(text: string) {
  const s = currentSlide()
  const { bars } = current()
  const reach = bars
    ? [bars.reference, ...bars.rows].reduce((bp, r) => bp + r.bp, 0)
    : 0
  const [row, ...shifts] = text.split(',').map(Number)
  if (
    s &&
    row !== undefined &&
    s.whole[row] !== undefined &&
    shifts.length === s.whole.length &&
    shifts.every(shift => Math.abs(shift) <= reach)
  ) {
    slide = { whole: s.whole, shifts, from: shifts, startMs: 0 }
    lead = row
  }
}

/** Lines the rows up over what the pane shows between `left` and `right` px */
export function followRows(left: number, right: number) {
  const s = currentSlide()
  const { bars, rowGuides } = current()
  if (s && bars && rowGuides && state.owner === 'user') {
    const { scaleX } = axis()
    const bpAt = (px: number) => (px - state.translateX) / scaleX - bars.origin
    const placed = walkRowShifts(rowGuides, {
      view: { start: bpAt(left), end: bpAt(right) },
      held: s.shifts,
      lead,
    })
    const moved = placed[0] ?? 0
    if (placed.some((shift, row) => shift !== s.shifts[row])) {
      const short = slidingShort()
      const shifts = placed.map(shift => shift - moved)
      const from = s.shifts.map(
        (shift, row) => shift + (short?.[row] ?? 0) - moved,
      )
      state.translateX += moved * scaleX
      slide = {
        whole: s.whole,
        shifts,
        from: stillMotion.matches ? shifts : from,
        startMs: performance.now(),
      }
    }
  }
}
