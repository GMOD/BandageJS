import {
  LINK_PX,
  NODE_COLOR_PRESETS,
  NODE_WIDTH_PRESETS,
  statedSpec,
} from '@jbrowse/bandage-core'
import { expect, test } from '@playwright/test'

import {
  DEFAULTS,
  TOGGLES,
  THICKNESSES,
  flatOf,
  persisted,
  readStored,
  withEnds,
  withFacet,
  withLayout,
  withNodeColor,
  withNodeThickness,
  withNodeWidth,
} from '../../src/settings'

import type { Toggle } from '../../src/settings'
import type { GraphSpec } from '@jbrowse/bandage-core'

test('the defaults are what the page drew before the spec', () => {
  expect(DEFAULTS).toEqual({
    mode: 'force',
    color: 'auto',
    nodeWidth: 'walks',
    engine: 'fmmm',
    quality: 2,
    bubbleSpread: 'auto',
    showBubbles: false,
    showDeletionEdges: true,
    showSmallSites: false,
    lineEnds: 'tip',
    drawPaths: false,
    showGenes: true,
    nodeLengthLabels: true,
    walkStrip: false,
    facet: '',
    facetColumns: 0,
    spacing: 1,
    componentSeparation: 1,
    nodeThickness: 6,
  })
})

test('each switch states only itself, and back off states nothing', () => {
  const stated: [Toggle, GraphSpec][] = [
    ['showBubbles', { bubbles: { show: true } }],
    ['showDeletionEdges', { deletions: { show: false } }],
    ['showSmallSites', { sites: { small: { show: true } } }],
    ['drawPaths', { paths: { show: true } }],
    ['showGenes', { genes: { show: false } }],
    ['nodeLengthLabels', { labels: { lengths: { show: false } } }],
    ['walkStrip', { rows: { show: true } }],
  ]
  for (const [key, expected] of stated) {
    const flipped = statedSpec(TOGGLES[key]({}, !DEFAULTS[key]))
    expect(flipped).toEqual(expected)
    expect(flatOf(flipped)[key]).toBe(!DEFAULTS[key])
    expect(statedSpec(TOGGLES[key](flipped, DEFAULTS[key]))).toEqual({})
  }
})

test('every colour the menu offers reads back as itself', () => {
  for (const { value } of NODE_COLOR_PRESETS) {
    expect(flatOf(statedSpec(withNodeColor({}, value))).color).toBe(value)
  }
  expect(statedSpec(withNodeColor({}, 'auto'))).toEqual({})
  expect(statedSpec(withNodeColor({}, 'depth'))).toEqual({
    nodes: { encoding: { color: { field: 'depth' } } },
  })
})

test('node width and thickness each keep the other', () => {
  for (const { value: width } of NODE_WIDTH_PRESETS) {
    for (const { value: px } of THICKNESSES) {
      const a = flatOf(withNodeThickness(withNodeWidth({}, width), px))
      const b = flatOf(withNodeWidth(withNodeThickness({}, px), width))
      for (const s of [a, b]) {
        expect([s.nodeWidth, s.nodeThickness]).toEqual([width, px])
      }
    }
  }
  expect(statedSpec(withNodeWidth({}, 'uniform'))).toEqual({
    nodes: { encoding: { strokeWidth: { value: 6 } } },
    links: { encoding: { strokeWidth: { value: LINK_PX } } },
  })
  expect(
    statedSpec(withNodeWidth(withNodeWidth({}, 'uniform'), 'walks')),
  ).toEqual({})
})

test('the layout, the line ends and the facet read back as set', () => {
  const s = withFacet(
    withEnds(
      withLayout(
        {},
        {
          mode: 'ordered',
          engine: 'stress',
          quality: 0,
          spread: 'open',
          spacing: 2,
          separation: 3,
        },
      ),
      false,
    ),
    'sample',
  )
  expect(flatOf(s)).toEqual({
    ...DEFAULTS,
    mode: 'ordered',
    engine: 'stress',
    quality: 0,
    bubbleSpread: 'open',
    spacing: 2,
    componentSeparation: 3,
    lineEnds: 'stop',
    facet: 'sample',
  })
  expect(withFacet(s, '').facet).toBeUndefined()
})

test('a visit keeps the settings, not the graph on screen', () => {
  expect(
    persisted({
      data: { url: 'examples/a.gfa', format: { type: 'gfa' } },
      walks: [{ name: 'GRCh38#0#chr6' }],
      layout: { mode: 'ordered', along: 'GRCh38#0#chr6' },
      rows: { show: true, kept: ['HG00097'] },
      genes: { show: false, data: { hubs: ['https://example.org/hub.json'] } },
    }),
  ).toEqual({
    layout: { mode: 'ordered' },
    rows: { show: true },
    genes: { show: false },
  })
})

test('a saved spec this build cannot read starts over from the defaults', () => {
  expect(readStored({ bubbles: { show: true } })).toEqual({
    bubbles: { show: true },
  })
  expect(readStored({ showBubbles: true, format: 2 })).toEqual({})
  expect(readStored({ bubbles: { show: 'yes' } })).toEqual({})
  for (const raw of [null, 'force', 3, []]) {
    expect(readStored(raw)).toEqual({})
  }
})
