// A graph of more steps than the page cuts, 4.3 million: 210 haplotypes over
// 20,500 nodes of 10 bp. H1 to H3 carry 6 kb after node 5,000, and H11 to H60
// skip the 8 kb from node 12,000
const NODES = 20_500
const HAPLOTYPES = 210
const BP = 10

const steps = (from, to) =>
  Array.from({ length: to - from }, (_, i) => `>${from + i}`).join('')
const before = steps(1, 5001)
const middle = steps(5001, 12_001)
const skipped = steps(12_001, 12_801)
const after = steps(12_801, NODES + 1)

const out = ['H\tVN:Z:1.1', 'S\t30000\t*\tLN:i:6000']
for (let i = 1; i <= NODES; i++) {
  out.push(`S\t${i}\t*\tLN:i:${BP}`)
}
for (let i = 2; i <= NODES; i++) {
  out.push(`L\t${i - 1}\t+\t${i}\t+\t0M`)
}
out.push(
  'L\t5000\t+\t30000\t+\t0M',
  'L\t30000\t+\t5001\t+\t0M',
  'L\t12000\t+\t12801\t+\t0M',
  `W\tREF\t0\tchr1\t0\t${NODES * BP}\t${before}${middle}${skipped}${after}`,
)
for (let h = 1; h <= HAPLOTYPES; h++) {
  const carries = h <= 3
  const skips = h > 10 && h <= 60
  const bp = NODES * BP + (carries ? 6000 : 0) - (skips ? 8000 : 0)
  out.push(
    `W\tH${h}\t1\tc\t0\t${bp}\t${before}${carries ? '>30000' : ''}${middle}${skips ? '' : skipped}${after}`,
  )
}
console.log(out.join('\n'))
