import { WALK_FIELDS, WALK_SCHEMES } from '@jbrowse/bandage-core'

import { readLiftedWalks } from './sources'
import { withFacet } from './settings'
import { state, updateSpec } from './state'
import { rebuild } from './view'

import type { Facet } from './settings'
import type {
  ColorChannel,
  Graph,
  LaneField,
  WalkEncoding,
  WalkLayer,
  WalkSpec,
} from '@jbrowse/bandage-core'

const walkFieldOf = (field: LaneField | undefined) => {
  const name = field === 'position' ? 'reference' : field
  return WALK_FIELDS.find(f => f.value === name)?.value
}

const laneFieldOf = (field: WalkEncoding['field'] | undefined) =>
  field === 'reference' ? 'position' : field

function walkSchemeOf(channel: ColorChannel<LaneField>) {
  const scheme = channel.scale?.scheme
  const name = typeof scheme === 'object' ? scheme.name : scheme
  return WALK_SCHEMES.find(s => s.value === name)?.value
}

function layerColorOf(channel: ColorChannel<LaneField>) {
  const field = walkFieldOf(channel.field)
  const scheme = walkSchemeOf(channel)
  return {
    ...(field ? { field } : {}),
    ...(scheme ? { scheme } : {}),
    ...(channel.value ? { value: channel.value } : {}),
  }
}

export function walkLayerOf(walk: WalkSpec): WalkLayer {
  const channel = walk.encoding?.color
  return channel
    ? { walk: walk.name, color: layerColorOf(channel) }
    : { walk: walk.name }
}

function laneColorOf(color: Partial<WalkEncoding>): ColorChannel<LaneField> {
  const field = laneFieldOf(color.field)
  return {
    ...(field ? { field } : {}),
    ...(color.scheme ? { scale: { scheme: color.scheme } } : {}),
    ...(color.value ? { value: color.value } : {}),
  }
}

export function walkSpecOf(layer: WalkLayer): WalkSpec {
  return layer.color
    ? { name: layer.walk, encoding: { color: laneColorOf(layer.color) } }
    : { name: layer.walk }
}

// Walks a link names, lifted once the graph it names has opened
let asked: WalkLayer[] = []

export function askWalks(walks: readonly WalkSpec[] = []) {
  asked = walks.map(walkLayerOf)
}

export const askedWalks = () => asked.map(l => l.walk)

// The walks to lift in a graph just opened: those a link asked for, or those
// `kept` from the graph it replaces, colours and all, where it has them
export function takeAskedWalks(graph: Graph, kept?: WalkLayer[]) {
  const names = new Set(graph.paths?.map(p => p.name))
  const layers = (kept ?? asked).filter(l => names.has(l.walk))
  asked = []
  return layers
}

// The lifted walks as the spec states them, each with its colour
export const walkSpecs = () => state.walkLayers.map(walkSpecOf)

const walkListeners: (() => void)[] = []

export function onWalksChange(listener: () => void) {
  walkListeners.push(listener)
}

function changed() {
  for (const listener of walkListeners) {
    listener()
  }
  rebuild()
}

// Lift the walks named, in that order, keeping the colour any already had,
// and cut again to read any the cut abridged in full where they fit
export function liftWalks(names: string[]) {
  const had = new Map(state.walkLayers.map(l => [l.walk, l]))
  state.walkLayers = names.map(walk => had.get(walk) ?? { walk })
  changed()
  readLiftedWalks(names.filter(name => !had.has(name)))
}

export function toggleWalk(name: string) {
  const names = state.walkLayers.map(l => l.walk)
  liftWalks(
    names.includes(name) ? names.filter(n => n !== name) : [...names, name],
  )
}

export function setWalkColor(name: string, color: Partial<WalkEncoding>) {
  state.walkLayers = state.walkLayers.map(l =>
    l.walk === name ? { ...l, color: { ...l.color, ...color } } : l,
  )
  changed()
}

export function setFacet(facet: Facet) {
  updateSpec(s => withFacet(s, facet))
  changed()
}
