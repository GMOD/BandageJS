import { ROW_HEIGHT_PX, figureSvg } from '@jbrowse/bandage-core'

import { referenceName } from './reference'
import {
  abridged,
  current,
  drawSpec,
  shown,
  state,
  stripGenes,
  stripRows,
} from './state'

import type { GraphSpec } from '@jbrowse/bandage-core'

// Room beyond the rows for the figure's margins and key
const FIGURE_ROOM_PX = 400

// The tallest the figure can be: the pane, or as much as holds every row, which
// the pane scrolls through and a figure cannot
function figureHeight() {
  const { bars, pitch } = current()
  return bars
    ? Math.max(
        state.height,
        (bars.rows.length + 1) * (pitch?.rowPx ?? ROW_HEIGHT_PX) +
          FIGURE_ROOM_PX,
      )
    : state.height
}

// The spec the figure draws: the drawing's, at the pane's size, naming the
// reference as the key on screen does, and fitted to a popped bubble's own
// extent as it is on screen
function figureSpec(): GraphSpec {
  const s = drawSpec()
  const name = referenceName()
  return {
    ...s,
    width: state.width,
    height: figureHeight(),
    ...(name ? { labels: { ...s.labels, reference: { value: name } } } : {}),
    ...(state.stack.length > 0 ? { frame: 'drawing' } : {}),
    ...(current().bars
      ? {
          facet: undefined,
          rows: {
            ribbons: { show: current().ribbons !== undefined },
            ...(current().rowShifts ? { align: 'shared' } : {}),
          },
        }
      : {}),
  }
}

// why Export SVG can't draw the current layout, if it can't
export function exportBlocked() {
  return !state.layout
    ? 'Open a graph first'
    : state.layout.tubeMap
      ? 'A tube map draws no nodes to export'
      : undefined
}

export function exportSvg() {
  const { graph, layout } = state
  if (!graph || !layout) {
    return
  }
  const d = current()
  const strip = stripRows()
  const svg = figureSvg(graph, layout, {
    spec: figureSpec(),
    abridged: abridged(),
    genes: shown('genes') ? state.genes : undefined,
    walkRows: d.bars,
    walkRowPitch: d.pitch,
    rowGenes: d.rowGenes,
    rowGeneGaps: state.walkGeneNote,
    walkStrip: strip && {
      rows: strip,
      rowGenes: stripGenes(strip),
      rowGeneGaps: state.walkGeneNote,
    },
  })
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${graph.name.replaceAll(/[^\w.-]+/g, '_')}.svg`
  a.click()
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 0)
}
