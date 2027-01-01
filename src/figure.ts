import { figureSvg } from '@jbrowse/bandage-core'

import { referenceName } from './reference'
import { abridged, drawnFor, shown, state } from './state'

import type { GraphSpec } from '@jbrowse/bandage-core'

// The spec the figure draws: the drawing's, at the pane's size, naming the
// reference as the key on screen does, and fitted to a popped bubble's own
// extent as it is on screen
function figureSpec(): GraphSpec {
  const s = drawnFor()
  const name = referenceName()
  return {
    ...s,
    width: state.width,
    height: state.height,
    ...(name ? { labels: { ...s.labels, reference: { value: name } } } : {}),
    ...(state.stack.length > 0 ? { frame: 'drawing' } : {}),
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
  const svg = figureSvg(graph, layout, {
    spec: figureSpec(),
    abridged: abridged(),
    genes: shown('genes') ? state.genes : undefined,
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
