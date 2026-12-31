const base = import.meta.env.BASE_URL

export const repo = 'https://github.com/GMOD/BandageJS'

export interface SiteLink {
  label: string
  href: string
}

export interface DocPage extends SiteLink {
  slug: string
  body: string
  source: string
  group: DocGroup
}

export const docGroups = ['Guide', 'Reference'] as const
type DocGroup = (typeof docGroups)[number]

export const demo: SiteLink = {
  label: 'Open the demo',
  href: `${base}/demo/`,
}

function doc(
  group: DocGroup,
  slug: string,
  label: string,
  body: string,
): DocPage {
  return {
    group,
    slug,
    label,
    body,
    source: `docs/${slug}.md`,
    href: `${base}/${slug}/`,
  }
}

export const docs = [
  doc(
    'Guide',
    'gallery',
    'Gallery',
    'Figures drawn in BandageJS, each described',
  ),
  doc(
    'Guide',
    'data',
    'Loading your own data',
    'GFA files, regions of a whole-genome pangenome and gbz-base databases',
  ),
  doc('Guide', 'guide', 'User guide', 'Layouts, haplotypes, genes and links'),
  doc(
    'Reference',
    'how-it-works',
    'How it works',
    'The layout, the libraries and the differences from Bandage',
  ),
  doc(
    'Reference',
    'developing',
    'Developing',
    'Building, testing and deploying',
  ),
]
