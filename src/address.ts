import { readGraphSpec } from '@jbrowse/bandage-core'

import type { GraphSpec } from '@jbrowse/bandage-core'

// The page's address after `#`, rewritten in place as the view changes so that
// it links back to what is on screen: the spec whole as `spec`, and beside it
// what is on screen rather than how it is drawn, the `view` and the selected
// `node`

const hashParams = () => new URLSearchParams(location.hash.slice(1))

function replaceHash(params: URLSearchParams) {
  history.replaceState(
    null,
    '',
    params.size ? `${location.pathname}#${params}` : location.pathname,
  )
}

// whether the address names a graph; a file opened from this computer has
// nothing to link to
export const linkable = () => hashParams().has('spec')

export function writeSpec(spec: GraphSpec | undefined) {
  const params = hashParams()
  if (spec) {
    params.set('spec', JSON.stringify(spec))
  } else {
    params.delete('spec')
    params.delete('view')
    params.delete('node')
  }
  replaceHash(params)
}

// Sets `key` beside the spec of an address that names a graph, or takes it
// away where `value` is empty
export function writeBeside(key: 'view' | 'node', value: string) {
  const params = hashParams()
  if (params.has('spec')) {
    if (value) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    replaceHash(params)
  }
}

// The layout point at the pane's centre and the zoom, as `view` states them
export interface View {
  x: number
  y: number
  scale: number
}

const short = (n: number) => String(Number(n.toPrecision(6)))

export function formatView(v: View) {
  return [v.x, v.y, v.scale].map(short).join(',')
}

export function parseView(text: string | null): View | undefined {
  const [x, y, scale] = (text ?? '').split(',').map(Number)
  return text && [x, y, scale].every(n => Number.isFinite(n)) && scale! > 0
    ? { x: x!, y: y!, scale: scale! }
    : undefined
}

export interface Address {
  spec?: GraphSpec
  view?: View
  node?: string
  problems: string[]
}

function parsed(text: string): { value?: unknown; problem?: string } {
  try {
    const value: unknown = JSON.parse(text)
    return { value }
  } catch {
    return { problem: 'spec: not JSON' }
  }
}

// What an address asks: the spec it states, read whole or refused with each
// problem named, and the view and node beside it
export function readAddress(hash: string): Address {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const text = params.get('spec')
  const json = text === null ? undefined : parsed(text)
  const read =
    json && json.problem === undefined ? readGraphSpec(json.value) : undefined
  return {
    spec: read?.spec,
    view: parseView(params.get('view')),
    node: params.get('node') ?? undefined,
    problems: [
      ...(json?.problem ? [json.problem] : []),
      ...(read?.problems ?? []).map(p => `${p.path}: ${p.message}`),
    ],
  }
}

// Each setting a link from before the spec named, by the spec path it became
const RETIRED_PARAMS = new Map([
  ['gfa', 'data.url'],
  ['walks', 'data.url'],
  ['gbz', 'data.url'],
  ['index', 'data.index'],
  ['loc', 'data.region'],
  ['ref', 'data.reference'],
  ['haps', 'data.haplotypes'],
  ['expand', 'data.expand'],
  ['links', 'data.links'],
  ['hub', 'genes.data.hubs'],
  ['assembly', 'genes.data.assembly'],
  ['contigs', 'genes.data.contigs'],
  ['layout', 'layout.mode'],
  ['along', 'layout.along'],
  ['engine', 'layout.engine'],
  ['quality', 'layout.quality'],
  ['spacing', 'layout.spacing'],
  ['separation', 'layout.separation'],
  ['spread', 'layout.spread'],
  ['walk', 'walks[].name'],
  ['facet', 'facet.field'],
  ['columns', 'facet.columns'],
  ['color', 'nodes.encoding.color'],
  ['width', 'nodes.encoding.strokeWidth'],
  ['thickness', 'nodes.encoding.strokeWidth'],
  ['bubbles', 'bubbles.show'],
  ['deletions', 'deletions.show'],
  ['genes', 'genes.show'],
  ['lengths', 'labels.lengths.show'],
  ['paths', 'paths.show'],
  ['bars', 'rows.show'],
  ['smallsites', 'sites.small.show'],
  ['lineends', 'ends.show'],
])

interface Retired {
  param: string
  path: string
}

// An address from before the spec, whose settings sat in the query string:
// none for an address without one, else each setting it names with the spec
// path it became
export function retiredQuery(search: string) {
  const query = new URLSearchParams(search)
  return query.size > 0
    ? [...new Set(query.keys())].flatMap(param => {
        const path = RETIRED_PARAMS.get(param)
        return path ? [{ param, path }] : []
      })
    : undefined
}

export const retiredNote = (renamed: Retired[]) =>
  `This link is from an older BandageJS, whose settings sat after "?"; they now sit after "#" as one spec${
    renamed.length
      ? ` (${renamed.map(r => `${r.param} is now ${r.path}`).join(', ')})`
      : ''
  }, so ask for a new link`
