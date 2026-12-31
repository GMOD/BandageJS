# How it works

BandageJS is a static page with no server of its own. It draws with
[@jbrowse/bandage-core](https://github.com/GMOD/bandage-core), the library
[ggbandage](https://github.com/GMOD/ggbandage) and the JBrowse graph genome
viewer plugin draw with too, so a graph looks the same in all three.

## Bandage's layout, compiled to wasm

Bandage lays a graph out with the fast multipole multilevel method (FMMM) of the
[OGDF](https://www.ogdf.uni-osnabrueck.de/) C++ library.
[@jbrowse/graph-fmmm-layout](https://github.com/GMOD/graph-fmmm-layout) contains
a port of BandageNG's layout code and a vendored OGDF, compiled with Emscripten
to wasm and inlined into one JavaScript module.

- Each node is a chain of segments, more for a longer node, so a long node bends
  through the drawing as it does in Bandage
- The layout is seeded, so the same graph always draws the same picture, where
  BandageNG draws a different one each run
- It runs in a web worker, so the page stays responsive while a large graph lays
  out

A graph with a reference is laid out by a second force-directed engine,
[@jbrowse/graph-stress-layout](https://github.com/GMOD/graph-stress-layout),
which draws the reference straight and places each variant against it. A
reference that passes a node twice keeps FMMM, which draws its loop as a ring.
The Layout menu has both. bandage-core adds the layouts along the reference,
such as haplotype rows and the tube map, which the
[user guide](guide.md#layouts) lists.

## A region of a whole-genome pangenome

Bandage reads a whole GFA into memory, which suits an assembly graph or a
pangenome of one region but not a whole-genome pangenome. The HPRC release 2
graph's walk file alone is 1.6 GB.

- [gfa-to-tabix](https://github.com/GMOD/gfa-to-tabix) converts the GFA once
  into a walk file: every haplotype's path, cut into pieces filed by position on
  a reference genome, with an index beside it
- [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) reads the nodes and
  walks under a region with a few HTTP range requests, so only the blocks under
  the region are downloaded, from S3 or any server that answers range requests
- With each haplotype the cut keeps its departures, the places it leaves the
  reference and rejoins it, so what it skips, adds or turns round reads
  correctly even when one end of it lies outside the region
- A [gbz-base](https://github.com/jltsiren/gbz-base) database (`.gbz.db`) is
  read the same way, by range requests

[Loading your own data](data.md#a-region-of-a-whole-genome-pangenome) shows how
to open one.

## Haplotypes on the graph

A GFA's P and W lines are the haplotypes, and BandageJS draws them on the graph
rather than only listing them.

- **Threads:** highlighted haplotypes run side by side through the nodes they
  share, each in its own colour, so where they part is where they differ
- **A thread per pass:** a haplotype that loops round a repeat steps on the same
  nodes once per trip, and each trip can be its own thread, named beside it, so
  the copies of a repeat are drawn apart
- **Panels:** one panel per haplotype on a shared layout, coloured along its
  length
- **Haplotype rows:** one bar per haplotype along its own sequence, joined to
  the next by ribbons where the two take the same path, so a repeat expansion
  shows as a longer bar and an inversion as a crossed ribbon

The [user guide](guide.md#highlighting-haplotypes) covers each.

## Differences from Bandage

- [Bandage](https://github.com/rrwick/Bandage), and its maintained fork
  [BandageNG](https://github.com/asl/BandageNG), is a desktop app for working on
  a de novo assembly. It loads a whole graph, searches it with BLAST, edits it
  and saves the result
- BandageJS is a web page for looking at a pangenome. It opens a region of a
  graph of many genomes, draws the haplotypes against a reference and its genes,
  and shares the view as a link

A de novo assembly opens in both, and BandageJS draws it with Bandage's layout.

| Area            | Bandage                                               | BandageJS                                                                                                                          |
| --------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Runs as         | Desktop app (Qt) and a command line                   | A static web page; nothing to install                                                                                              |
| Formats read    | GFA, FASTG, Velvet LastGraph, ASQG, Trinity FASTA     | GFA and rGFA, plain or gzipped; walk files and gbz-base databases by range requests                                                |
| Graph size      | The whole graph in memory                             | A whole GFA, or a region cut from a whole-genome pangenome                                                                         |
| Layout          | FMMM, a different picture each run                    | The same FMMM, seeded so a graph always draws the same; a stress layout and layouts along the reference                            |
| Paths and walks | One path at a time, typed by hand, such as `9+, 12-`  | Every walk drawable: overlaid threads, a panel per walk, haplotype rows, tube map                                                  |
| Reference       | None                                                  | From rGFA tags or a chosen walk; nodes placed and coloured by reference position                                                   |
| Genes           | None                                                  | Gene tracks read from JBrowse hubs, or your own GFF3, GTF or BED                                                                   |
| Bubbles         | None                                                  | Found in the graph, each openable on its own                                                                                       |
| Sequence search | BLAST, with hits drawn on nodes                       | None; find by node name, region or gene name                                                                                       |
| Editing         | Remove, duplicate and merge nodes; save GFA and FASTA | None; fold variants, merge unbranched chains and unstrand change only the drawing                                                  |
| Export          | PNG, JPG and SVG; GFA and FASTA                       | SVG                                                                                                                                |
| Sharing a view  | Save an image                                         | File → Copy link copies an address that opens the same view                                                                        |
| Scripting       | `Bandage image`, `info`, `querypaths`, `reduce`       | The same spec draws in R ([ggbandage](https://github.com/GMOD/ggbandage)), in JBrowse, and with `bandage-figure` from bandage-core |

### Bandage features missing from BandageJS

- **BLAST.** Bandage builds a BLAST database from the graph, draws query hits on
  nodes, and can limit the drawing to the nodes around a hit. BandageJS has no
  sequence search
- **Other assembler formats.** FASTG (SPAdes), LastGraph (Velvet), ASQG (SGA)
  and Trinity FASTA must be converted to GFA first
- **Editing and saving the graph.** Bandage removes, duplicates and merges
  nodes, and saves the graph or a selection as GFA or FASTA. BandageJS reads
  only; its transforms change the drawing, not the file
- **Node sequences.** Bandage copies a node's or a path's sequence. BandageJS's
  node details give length, depth, links, walks and genes, but not the sequence
- **Scope by distance or depth.** Bandage draws only the nodes within some
  number of steps of chosen nodes, or within a depth range. BandageJS narrows a
  pangenome by region instead
- **Double-stranded drawing.** Bandage can draw each node and its reverse
  complement as two. BandageJS draws one node per segment, marked where it is
  read reverse-complemented
- **Custom labels and colours from a CSV,** and labels showing a node's depth or
  BLAST hits
- **Graph statistics** from `Bandage info`, such as N50, total length and dead
  ends
- **Raster export.** BandageJS exports SVG only
- **Multi-node selection.** BandageJS selects and drags one node at a time

## Libraries

| Library                                                                     | What it does here                                    |
| --------------------------------------------------------------------------- | ---------------------------------------------------- |
| [@jbrowse/bandage-core](https://github.com/GMOD/bandage-core)               | parsing, the layouts along the reference, drawing    |
| [@jbrowse/graph-fmmm-layout](https://github.com/GMOD/graph-fmmm-layout)     | Bandage's FMMM layout, from OGDF, as wasm            |
| [@jbrowse/graph-stress-layout](https://github.com/GMOD/graph-stress-layout) | the stress layout, with the reference drawn straight |
| [gfa-to-tabix](https://github.com/GMOD/gfa-to-tabix)                        | writes walk files from a GFA                         |
| [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js)                     | reads a region of a walk file                        |
| [@gmod/gbz-base](https://github.com/GMOD/gbz-base-js)                       | reads a region of a gbz-base database                |

[Developing](developing.md) maps the source files and covers building and
testing.
