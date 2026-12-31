# BandageJS

BandageJS draws genome graphs in a web browser, in the style of
[Bandage](https://github.com/rrwick/Bandage). It opens de novo assembly graphs
and regions of whole-genome pangenomes, and marks the genes and haplotypes on
them.

**[Open the demo](https://gmod.org/BandageJS/demo/)** ·
[Load your own data](docs/data.md) · [User guide](docs/guide.md)

<table>
<tr>
<td width="50%"><a href="docs/gallery.md"><img src="img/amy1_threads.png" alt="Three human haplotypes through the amylase genes"></a><br>Three human haplotypes through the amylase genes</td>
<td width="50%"><a href="docs/gallery.md"><img src="img/ecoli_genes.png" alt="An E. coli pangenome with K-12's genes"></a><br>An E. coli pangenome with K-12's genes</td>
</tr>
<tr>
<td width="50%"><a href="docs/gallery.md"><img src="img/kiv2_strip.png" alt="Walk rows under the graph of the LPA gene"></a><br>Walk rows under the graph of the LPA gene</td>
<td width="50%"><a href="docs/gallery.md"><img src="img/assembly_graph.png" alt="A de novo assembly graph"></a><br>A de novo assembly graph</td>
</tr>
</table>

## Docs

- [Gallery](docs/gallery.md): more figures, each described
- [Loading your own data](docs/data.md): GFA files, walk files and gbz-base
- [User guide](docs/guide.md): layouts, haplotypes and genes
- [Walk files](docs/walk-files.md): opening a region, step by step
- [Link reference](docs/links.md): what a shared link holds
- [How it works](docs/how-it-works.md): Bandage's layout as wasm, walk files and
  haplotype threads
- [Differences from Bandage](docs/differences-from-bandage.md): what each is
  for, and what one has that the other lacks

## See also

- [ggbandage](https://github.com/GMOD/ggbandage): the same drawings in R with
  ggplot2
- [jbrowse-plugin-graphgenomeviewer](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer):
  these graphs in JBrowse 2
- [Pangenome tutorials](https://jbrowse.org/jb2/docs/tutorials/#pangenomes): on
  jbrowse.org

## License

GPL-3.0-or-later, building on [BandageNG](https://github.com/asl/BandageNG) and
[OGDF](https://www.ogdf.uni-osnabrueck.de/)
