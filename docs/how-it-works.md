# How it works

BandageJS runs the same JavaScript as
[ggbandage](https://github.com/GMOD/ggbandage) and the JBrowse graph genome
viewer plugin:

- [@jbrowse/bandage-core](https://github.com/GMOD/bandage-core) (npm): parsing,
  layout and drawing, and the gbz-base cut
- [@jbrowse/graph-fmmm-layout](https://github.com/GMOD/graph-fmmm-layout) (npm):
  Bandage's own force-directed layout (FMMM), compiled from C++ to wasm
- [@jbrowse/graph-stress-layout](https://github.com/GMOD/graph-stress-layout)
  (npm): the stress layout, which draws the reference straight
- [gfa-to-tabix](https://github.com/GMOD/gfa-to-tabix): writes walk files
- [@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) (npm): reads a region
  of them

bandage-core bundles both force-directed engines for the browser, next to its
own reference-anchored layouts, and BandageJS runs them in a web worker so the
page stays responsive while a large graph lays out. A walk file or a `.gbz.db`
is read by range requests, so only the blocks under the region are downloaded.

[Developing](developing.md) maps the source files and covers building and
testing.
