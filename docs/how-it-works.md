# How it works

panbandage is a static page with no server of its own. It draws with
[@jbrowse/bandage-core](https://github.com/GMOD/bandage-core), the library
[ggbandage](https://github.com/GMOD/ggbandage) and the JBrowse graph genome
viewer plugin draw with too, so a graph looks the same in all three.

Three things set it apart from a desktop Bandage session:

- [Bandage's own layout](#bandages-layout-compiled-to-wasm), compiled to wasm
  and run in the browser
- [Walk files](#a-region-of-a-whole-genome-pangenome), which let it open a
  region of a whole-genome pangenome without downloading the pangenome
- [Haplotypes drawn on the graph](#haplotypes-on-the-graph), as threads, panels
  and rows

## Bandage's layout, compiled to wasm

Bandage lays a graph out with the fast multipole multilevel method (FMMM) of the
[OGDF](https://www.ogdf.uni-osnabrueck.de/) C++ library.
[@jbrowse/graph-fmmm-layout](https://github.com/GMOD/graph-fmmm-layout) holds a
port of BandageNG's layout code and a vendored OGDF, compiled with Emscripten to
wasm and inlined into one JavaScript module.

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
such as walk rows and the tube map, which the [user guide](guide.md#layouts)
lists.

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

[Walk files](walk-files.md) walks through opening one.

## Haplotypes on the graph

A GFA's P and W lines are the haplotypes, and panbandage draws them on the graph
rather than only listing them.

- **Threads:** highlighted haplotypes run side by side through the nodes they
  share, each in its own colour, so where they part is where they differ
- **A thread per pass:** a haplotype that loops round a repeat steps on the same
  nodes once per trip, and each trip can be its own thread, named beside it, so
  the copies of a repeat are drawn apart
- **Panels:** one panel per haplotype on a shared layout, coloured along its
  length
- **Walk rows:** one bar per haplotype along its own sequence, so a repeat
  expansion shows as a longer bar, and loaded genes are drawn on each bar

The [user guide](guide.md#highlighting-haplotypes) covers each.

## The libraries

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
