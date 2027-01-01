# BandageJS

BandageJS draws genome graphs in a web browser, in the style of
[Bandage](https://github.com/rrwick/Bandage).

- Opens a single locus of a whole-genome pangenome, such as
  [LPA in the HPRC human pangenome](https://gmod.org/BandageJS/demo/#spec=%7B%22data%22%3A%7B%22url%22%3A%22https%3A%2F%2Fjbrowse.org%2Fdemos%2Fhprc%2Fhprc-v2.1-mc-grch38-f8.GRCh38.walks.gz%22%2C%22format%22%3A%7B%22type%22%3A%22walks%22%7D%2C%22region%22%3A%22chr6%3A160614797-160647758%22%2C%22haplotypes%22%3A%5B%22HG00097%22%2C%22HG00133%22%5D%7D%7D).
  It downloads only that region, from a file indexed with
  [gfa-to-tabix](https://github.com/GMOD/gfa-to-tabix)
- Opens whole GFA files, such as de novo assembly graphs
- Colours each haplotype's path through the graph, and outlines and names genes

**[Open the demo](https://gmod.org/BandageJS/demo/)** ·
[Load your own data](docs/data.md) · [User guide](docs/guide.md)

<table>
<tr>
<td width="50%"><a href="docs/gallery.md"><img src="img/cfh_graph.png" alt="The CFH genes as a graph, with an edge that skips CFHR3 and CFHR1"></a><br>The CFH genes as a graph, with an edge that skips CFHR3 and CFHR1</td>
<td width="50%"><a href="docs/gallery.md"><img src="img/kiv2_graph.png" alt="The KIV-2 repeat drawn as loops off the reference"></a><br>The KIV-2 repeat drawn as loops off the reference</td>
</tr>
<tr>
<td width="50%"><a href="docs/gallery.md"><img src="img/amy1_threads.png" alt="Haplotypes take different routes through the amylase genes"></a><br>Haplotypes take different routes through the amylase genes</td>
<td width="50%"><a href="docs/gallery.md"><img src="img/assembly_graph.png" alt="A de novo assembly graph"></a><br>A de novo assembly graph</td>
</tr>
</table>

## Docs

- [Gallery](docs/gallery.md): more figures, each described
- [Loading your own data](docs/data.md): GFA files, regions of a whole-genome
  pangenome and gbz-base databases
- [User guide](docs/guide.md): layouts, haplotypes, genes and links
- [How it works](docs/how-it-works.md): the layout, the libraries and the
  differences from Bandage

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
