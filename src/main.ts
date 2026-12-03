import './details'
import './input'
import './walkStrip'

import {
  examplesItems,
  fileItems,
  haplotypeItems,
  haplotypesShown,
  helpItems,
  layoutItems,
  viewItems,
} from './menuItems'
import { menuBar } from './menus'
import { loadExamples, openFromAddress } from './sources'
import { ui } from './ui'
import { onDraw } from './view'

const bar = menuBar(ui.menus, [
  { label: 'File', items: fileItems },
  { label: 'Examples', items: examplesItems },
  { label: 'Layout', items: layoutItems },
  { label: 'View', items: viewItems },
  { label: 'Haplotypes', items: haplotypeItems, shown: haplotypesShown },
  { label: 'Help', items: helpItems },
])
bar.refresh()
onDraw(() => {
  bar.refresh()
})

await loadExamples()
openFromAddress(location.hash, location.search)

// a link pasted into the address of an open page, which the page's own
// rewrites of the address never fire
addEventListener('hashchange', () => {
  openFromAddress(location.hash, '')
})
