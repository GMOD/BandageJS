#!/usr/bin/env node
//
// Reshoots the README and gallery figures in img/ from a fresh build, cutting
// the HPRC figures live from the hosted HPRC walk file.
//
// Usage:
//   node scripts/shoot-readme.mjs              # every figure, into img/
//   node scripts/shoot-readme.mjs cfh_facet    # one figure
//
// CHROME=/path/to/chrome overrides the browser.
import { execFileSync } from 'node:child_process'

import * as esbuild from 'esbuild'
import { launch } from 'puppeteer-core'

const TIMEOUT = 120_000

const HPRC_WALKS =
  'https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz'

const example = (file, spec = {}) => ({
  ...spec,
  data: { url: `examples/${file}`, format: { type: 'gfa' } },
})

const hprc = (region, haplotypes, spec = {}) => ({
  ...spec,
  data: { url: HPRC_WALKS, format: { type: 'walks' }, region, haplotypes },
})

const lifted = (...names) => names.map(name => ({ name }))

const KIV2 = 'chr6:160614797-160647758'
const CFH = 'chr1:196639999-196900000'

const AMY1 = 'chr1:103539999-103780000'

const HAPLOTYPE_ROWS = {
  layout: { mode: 'walkrows' },
  rows: { sort: 'shared', align: 'shared', ribbons: { show: true } },
}

// a thumbnail of the home page, the drawing alone at a width whose labels
// still read there
const THUMB = { size: [640, 460], scale: 2, bare: true }

const FIGURES = {
  cfh_graph: {
    spec: hprc(CFH, ['HG00097', 'HG02055']),
    ...THUMB,
  },
  cfh_rows: {
    spec: hprc(CFH, ['HG00097', 'HG02055'], HAPLOTYPE_ROWS),
    ...THUMB,
  },
  flna_rows: {
    spec: hprc(
      'chrX:154320000-154420000',
      ['HG00097', 'HG01123', 'HG02055'],
      HAPLOTYPE_ROWS,
    ),
    ...THUMB,
  },
  amy1_threads: {
    spec: hprc(AMY1, ['HG00099#2', 'HG002#2', 'HG02258#1'], {
      walks: lifted(
        'GRCh38#0#chr1',
        'HG00099#2#JBHDWP010000057.1',
        'HG002#2#chr1',
        'HG02258#1#CM085822.1',
      ),
    }),
    ...THUMB,
  },
  assembly_graph: {
    spec: example('assembly_graph.gfa', {
      nodes: {
        encoding: {
          color: {
            field: 'node',
            scale: { type: 'ordinal', scheme: 'random' },
          },
        },
      },
    }),
    ...THUMB,
  },
  c4_rows: {
    spec: hprc(
      'chr6:31980000-32050000',
      ['HG01081#1', 'HG00146#2', 'HG00133#1', 'HG00097'],
      HAPLOTYPE_ROWS,
    ),
    size: [1200, 560],
    scale: 2,
  },
  amy1_rows: {
    spec: hprc(
      AMY1,
      ['HG00097', 'HG00133', 'HG01123', 'HG02055'],
      HAPLOTYPE_ROWS,
    ),
    size: [1200, 700],
    scale: 2,
  },
  kiv2_force: {
    spec: example('hprc_kiv2.gfa'),
    size: [1400, 800],
  },
  kiv2_facet: {
    spec: hprc(KIV2, ['HG00097', 'HG00133'], {
      walks: lifted(
        'GRCh38#0#chr6',
        'HG00097#1#JBIRDD010000043.1',
        'HG00133#1#CM090050.1',
      ),
      facet: { field: 'walk', columns: 3 },
    }),
    size: [1400, 800],
  },
  kiv2_overlay: {
    spec: hprc(KIV2, ['HG00097', 'HG00133'], {
      walks: lifted(
        'GRCh38#0#chr6',
        'HG00097#1#JBIRDD010000043.1',
        'HG00133#1#CM090050.1',
      ),
    }),
    size: [1400, 800],
  },
  cfh_force: {
    spec: hprc(CFH, ['HG00097', 'HG02055', 'HG01123']),
    size: [1400, 800],
  },
  cfh_facet: {
    spec: hprc(CFH, ['HG00097', 'HG02055'], {
      walks: lifted(
        'GRCh38#0#chr1',
        'HG00097#1#CM094060.1',
        'HG02055#1#CM092205.1',
      ),
      facet: { field: 'walk', columns: 3 },
    }),
    size: [1400, 420],
  },
  mhc_force: {
    spec: example('hprc_mhc_class2.gfa'),
    size: [1400, 800],
  },
  ecoli_genes: {
    spec: example('ecoli_rgfa_slice.gfa'),
    size: [1400, 800],
  },
  ecoli_no_genes: {
    spec: example('ecoli_rgfa_slice.gfa', { genes: { show: false } }),
    size: [1400, 800],
  },
  // a gene file opened with File → Open genes…, then one of its genes found
  // by name and the node under it selected
  ecoli_own_genes: {
    spec: example('ecoli_rgfa_slice.gfa'),
    size: [1400, 800],
    genes: 'examples/ecoli_hya_operon.gff3',
    gene: 'hyaB',
  },
  tube_map: {
    spec: example('ecoli_pggb_subgraph.gfa', { layout: { mode: 'tubemap' } }),
    size: [1400, 520],
  },
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const names = process.argv.slice(2)
for (const name of names) {
  if (!(name in FIGURES)) {
    throw new Error(
      `no figure ${name}; one of ${Object.keys(FIGURES).join(',')}`,
    )
  }
}

execFileSync('node', ['build.mjs'], { stdio: 'inherit' })
const ctx = await esbuild.context({})
const { port } = await ctx.serve({ servedir: 'dist', port: 0 })
const browser = await launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
  headless: true,
})
try {
  for (const [
    name,
    { spec, size, scale = 1, bare, genes, gene },
  ] of Object.entries(FIGURES)) {
    if (names.length && !names.includes(name)) {
      continue
    }
    const page = await browser.newPage()
    page.setDefaultTimeout(TIMEOUT)
    await page.setViewport({
      width: size[0],
      height: size[1],
      deviceScaleFactor: scale,
    })
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('panbandage-hint-dismissed', 'true')
    })
    if (bare) {
      await page.evaluateOnNewDocument(() => {
        addEventListener('DOMContentLoaded', () => {
          const style = document.createElement('style')
          style.textContent =
            '#legends, .zoom, #caption, #hint { display: none !important }'
          document.head.append(style)
        })
      })
    }
    await page.goto(
      `http://localhost:${port}/#${new URLSearchParams({ spec: JSON.stringify(spec) })}`,
    )
    await page.waitForFunction(() =>
      (document.querySelector('#stats')?.textContent ?? '').includes('nodes'),
    )
    await page.waitForSelector('#loading', { hidden: true })
    // genes arrive after the drawing
    await page.waitForNetworkIdle({ idleTime: 500 })
    // the force layout settles over a few frames after the worker returns
    await sleep(3000)
    await page.mouse.move(0, size[1] - 1)
    if (genes) {
      const picker = await page.$('input[aria-label="Genes file"]')
      await picker.uploadFile(genes)
      await page.waitForFunction(
        file => document.querySelector('#legends')?.textContent.includes(file),
        {},
        genes.slice(genes.lastIndexOf('/') + 1),
      )
    }
    if (gene) {
      await page.keyboard.press('g')
      await page.keyboard.type(gene)
      await page.keyboard.press('Enter')
      await sleep(1500)
      const pane = await (await page.$('#pane')).boundingBox()
      await page.mouse.click(pane.x + pane.width / 2, pane.y + pane.height / 2)
      await sleep(800)
      await page.mouse.move(0, size[1] - 1)
      await sleep(300)
    }
    const shot = bare ? await page.$('#pane') : page
    await shot.screenshot({ path: `img/${name}.png` })
    console.log(`img/${name}.png`)
    await page.close()
  }
} finally {
  await browser.close()
  await ctx.dispose()
}
