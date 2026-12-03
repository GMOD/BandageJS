import {
  FACET_FIELDS,
  LAYOUT_MODES,
  NODE_COLOR_PRESETS,
  pathColorsLegible,
  presetOf,
} from '@jbrowse/bandage-core'
import { abridgedText } from '@gmod/gfa-tabix'

import { linkable } from './address'
import { layoutName } from './describe'
import { showAbout, showGuide, showOpenDialog } from './dialogs'
import { exportBlocked, exportSvg } from './figure'
import { WALK_LINKS, isWalksUrl, walkLinksOf } from './gbz'
import { loadGenes, noGenesReason, openGenes } from './genes'
import { jbrowseItems } from './jbrowseItems'
import { showHighlightDialog } from './highlightDialog'
import { rerunLayout } from './layout'
import { applySettings, showLayoutDialog } from './layoutDialog'
import { copyLink } from './linkView'
import { backboneOf, binding, referenceAssembly } from './reference'
import { choiceLabel, showReferenceDialog } from './referenceDialog'
import {
  examples,
  expandWalks,
  openExample,
  recut,
  reparse,
  setWalkLinks,
} from './sources'
import {
  abridged as abridgedWalks,
  drawnMode,
  facts,
  resolvedDefaults,
  settings,
  state,
  tube,
  updateSpec,
} from './state'
import { TOGGLES, withEnds, withLayout, withNodeColor } from './settings'
import { rebuild, scheduleDraw } from './view'
import { liftWalks, setFacet, toggleWalk } from './walks'

import type { MenuItem } from './menus'
import type { Toggle } from './settings'
import type { Example } from './sources'
import type {
  Graph,
  LayoutEngineKind,
  LayoutModeValue,
} from '@jbrowse/bandage-core'

function toggle(
  label: string,
  key: Toggle,
  disabled?: string,
  applied = () => {
    applySettings('geometry')
  },
): MenuItem {
  return {
    label,
    checked: settings[key],
    disabled: disabled !== undefined,
    detail: disabled,
    onClick: () => {
      updateSpec(s => TOGGLES[key](s, !settings[key]))
      applied()
    },
  }
}

const ENGINE_NAMES: readonly (readonly [LayoutEngineKind, string])[] = [
  ['fmmm', 'FMMM'],
  ['stress', 'stress'],
]

function chooseLayout(mode: LayoutModeValue, engine?: LayoutEngineKind) {
  updateSpec(s => withLayout(s, engine ? { mode, engine } : { mode }))
  state.modeOverride = undefined
  loadGenes()
  applySettings('layout')
}

// The layouts the graph can take; force-directed comes once per engine
export function layoutItems(): MenuItem[] {
  const graph = state.graph
  const modes = LAYOUT_MODES.filter(
    m => !graph || facts().drawable.has(m.value),
  )
  const drawn = drawnMode().value
  return [
    ...modes.flatMap((m): MenuItem[] =>
      m.value === 'force'
        ? ENGINE_NAMES.map(([engine, name]) => ({
            label: `${layoutName(m.label)} (${name})`,
            radio: true,
            checked: drawn === m.value && settings.engine === engine,
            onClick: () => {
              chooseLayout(m.value, engine)
            },
          }))
        : [
            {
              label: layoutName(m.label),
              radio: true,
              checked: drawn === m.value,
              onClick: () => {
                chooseLayout(m.value)
              },
            },
          ],
    ),
    { divider: true },
    { label: 'Rerun layout', onClick: rerunLayout, disabled: !graph },
    { label: 'Layout settings…', onClick: showLayoutDialog },
  ]
}

const NEEDS_REFERENCE = new Set(['position', 'rank'])

// A preset's name with what it means for this graph: Auto says what the graph
// resolves it to, the reference ramp names the assembly it runs along, and a
// colour no preset states, as a link may, is custom
function presetLabel(value: string): string {
  const assembly = referenceAssembly()
  return value === 'position'
    ? assembly
      ? `${assembly} position`
      : 'Reference position'
    : value === 'auto'
      ? `Auto (${presetLabel(
          presetOf(
            NODE_COLOR_PRESETS,
            resolvedDefaults().nodes?.encoding?.color,
          )?.value ?? '',
        )})`
      : (NODE_COLOR_PRESETS.find(p => p.value === value)?.label ?? 'Custom')
}

// Colours that need reference coordinates are left out for a graph without
function colourItems(): MenuItem[] {
  const referenced = !state.graph || !!state.graph.anchoredBy
  return NODE_COLOR_PRESETS.filter(
    p => referenced || !NEEDS_REFERENCE.has(p.value),
  ).map(p => ({
    label: presetLabel(p.value),
    radio: true,
    checked: p.value === settings.color,
    onClick: () => {
      updateSpec(spec => withNodeColor(spec, p.value))
      applySettings('geometry')
    },
  }))
}

const GENELESS_MODES = new Set(['tubemap', 'tubemapref'])

// What to draw. A row the graph can't use is left out; one the layout rules
// out stays, disabled, since another layout brings it back.
export function viewItems(): MenuItem[] {
  const mode = drawnMode()
  return [
    {
      label: `Colour: ${presetLabel(settings.color)}`,
      submenu: colourItems,
    },
    { divider: true },
    toggle('Bubbles', 'showBubbles'),
    toggle('Deletion edges', 'showDeletionEdges', undefined, () => {
      applySettings(state.layoutMode === 'force' ? 'layout' : 'geometry')
    }),
    toggle(
      'Small sites',
      'showSmallSites',
      mode.drawsNodes ? undefined : `Not drawn in the ${mode.label} layout`,
    ),
    ...(backboneOf(state.graph)
      ? [
          toggle(
            'Genes',
            'showGenes',
            GENELESS_MODES.has(mode.value)
              ? `Not drawn in the ${mode.label} layout`
              : noGenesReason(),
            () => {
              loadGenes()
              scheduleDraw()
            },
          ),
        ]
      : []),
    {
      label: 'Line end tips',
      checked: settings.lineEnds === 'tip',
      disabled: !mode.drawsNodes,
      detail: mode.drawsNodes
        ? undefined
        : `Not drawn in the ${mode.label} layout`,
      onClick: () => {
        updateSpec(s => withEnds(s, settings.lineEnds !== 'tip'))
        applySettings('geometry')
      },
    },
    toggle(
      'Node lengths',
      'nodeLengthLabels',
      mode.drawsNodes ? undefined : `Not drawn in the ${mode.label} layout`,
      scheduleDraw,
    ),
  ]
}

// The reference's assembly and what it opens, for a graph with one
function referenceFileItems(): MenuItem[] {
  if (!backboneOf(state.graph)) {
    return []
  }
  const bound = binding()
  return [
    { divider: true },
    {
      label:
        bound.status === 'bound'
          ? `Reference genome: ${choiceLabel(bound)}…`
          : bound.status === 'pending'
            ? 'Finding the reference genome…'
            : 'Choose reference genome…',
      disabled: bound.status === 'pending',
      onClick: showReferenceDialog,
    },
    { label: 'Open genes…', onClick: openGenes },
    ...jbrowseItems(),
  ]
}

export function fileItems(): MenuItem[] {
  return [
    { label: 'Open…', onClick: showOpenDialog },
    { divider: true },
    {
      label: 'Export SVG',
      disabled: !!exportBlocked(),
      detail: exportBlocked(),
      onClick: exportSvg,
    },
    {
      label: 'Copy link',
      disabled: !linkable(),
      detail: linkable()
        ? undefined
        : 'Open the graph from a url or database to link to it',
      onClick: () => {
        void copyLink()
      },
    },
    ...referenceFileItems(),
  ]
}

// Each walk once, by name, however many fragments of it the graph holds
function fragmentsOf(graph: Graph | undefined) {
  const fragments = new Map<string, number>()
  for (const a of graph?.anchoredBy === 'paths'
    ? (graph.anchorPaths ?? [])
    : []) {
    fragments.set(a.name, (fragments.get(a.name) ?? 0) + 1)
  }
  return fragments
}

export const haplotypesShown = () => facts().walkChoices.length > 0

// Highlighting walks, how highlighted walks are drawn, and what else draws
// them. A tube map draws every walk as a tube, so it highlights none.
function highlightItems(): MenuItem[] {
  const walks = facts().walkLabels
  const lifted = state.walkLayers.map(l => l.walk)
  return [
    ...(walks.size > 10 ? [{ search: 'Filter haplotypes' } as MenuItem] : []),
    { header: 'Highlight' },
    ...[...walks].map(([name, label]): MenuItem => ({
      label,
      checked: lifted.includes(name),
      onClick: () => {
        toggleWalk(name)
      },
    })),
    {
      label: 'Clear highlights',
      disabled: lifted.length === 0,
      onClick: () => {
        liftWalks([])
      },
    },
    ...(lifted.length > 1
      ? [
          { divider: true } as const,
          ...FACET_FIELDS.map((f): MenuItem => ({
            label: f.label,
            radio: true,
            checked: settings.facet === f.value,
            onClick: () => {
              setFacet(f.value)
            },
          })),
        ]
      : []),
    ...(lifted.length > 0
      ? [{ label: 'Colour highlighted…', onClick: showHighlightDialog }]
      : []),
  ]
}

export function haplotypeItems(): MenuItem[] {
  const graph = state.graph
  const paths = graph?.paths?.length ?? 0
  const mode = drawnMode()
  const fragments = fragmentsOf(graph)
  const cut = state.source?.gbz
  const others = [
    ...(!tube() && pathColorsLegible(paths)
      ? [toggle('Colour every haplotype', 'drawPaths')]
      : []),
    ...(paths > 1
      ? [
          toggle(
            'Bars under the graph',
            'walkStrip',
            mode.drawsNodes
              ? undefined
              : `Not drawn under the ${mode.label} layout`,
            () => {
              if (!recut()) {
                loadGenes()
                rebuild()
              }
            },
          ),
        ]
      : []),
    ...(fragments.size > 1
      ? [
          {
            label: graph?.referencePath
              ? `Reference haplotype: ${graph.referencePath}`
              : 'Reference haplotype',
            submenu: () =>
              [...fragments].map(([name, n]): MenuItem => ({
                label: n > 1 ? `${name}, ${n} fragments` : name,
                radio: true,
                checked: graph?.referencePath === name,
                onClick: () => {
                  reparse(name)
                },
              })),
          },
        ]
      : []),
  ]
  const links =
    cut && isWalksUrl(cut.db) && state.stack.length === 0
      ? [
          {
            label: 'Links drawn',
            submenu: () =>
              WALK_LINKS.map(({ value, label }): MenuItem => ({
                label,
                radio: true,
                checked: walkLinksOf(cut) === value,
                onClick: () => {
                  setWalkLinks(value)
                },
              })),
          },
        ]
      : []
  return [tube() ? [] : highlightItems(), abridgedItems(), others, links]
    .filter(group => group.length > 0)
    .flatMap((group, i) => (i ? [{ divider: true } as const, ...group] : group))
}

// A block per walk the cut abridged, which reads that walk in full
function abridgedItems(): MenuItem[] {
  const abridged = abridgedWalks()
  const { walkLabels } = facts()
  if (abridged.size === 0 || state.stack.length > 0) {
    return []
  }
  return [
    { header: 'Abridged: click one to load its steps' },
    ...[...abridged].map(([name, a]): MenuItem => ({
      label: abridgedText(a, walkLabels.get(name)),
      onClick: () => {
        expandWalks([name])
      },
    })),
  ]
}

export function helpItems(): MenuItem[] {
  return [
    { label: 'User guide', onClick: showGuide },
    { label: 'About', onClick: showAbout },
  ]
}

function exampleItem(x: Example): MenuItem {
  return {
    label: x.name,
    onClick: () => {
      openExample(x)
    },
  }
}

export function examplesItems(): MenuItem[] {
  return [
    { header: 'Cut live from the HPRC walk file, a few seconds each' },
    ...examples.filter(x => 'walks' in x).map(exampleItem),
    { header: 'Bundled GFA files' },
    ...examples.filter(x => 'file' in x).map(exampleItem),
  ]
}
