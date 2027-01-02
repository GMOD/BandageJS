# Gallery

Three walks are overlaid on the KIV-2 repeat, one colour each. GRCh38 is
charcoal, HG00097#1 blue (22 kb longer) and HG00133#1 orange (116 kb longer).
Only HG00133#1 passes through the large loop:

![GRCh38, HG00097#1 and HG00133#1 overlaid on the KIV-2 graph](../img/kiv2_overlay.png)

The CFH locus and its CFHR genes are drawn for three HPRC samples. An edge skips
CFHR3 and CFHR1. HG02055 and HG01123 take it, so they are 85 kb shorter here
than GRCh38, and HG00097 does not:

![The CFH locus in three HPRC samples, force-directed with genes](../img/cfh_force.png)

CFH is drawn with one panel per walk. GRCh38 and HG00097#1 run on through CFHR3
and CFHR1. HG02055#1 takes the edge that skips them, and runs 85 kb short:

![GRCh38, HG00097#1 and HG02055#1 through CFH, one panel each](../img/cfh_facet.png)

A slice of an HPRC rGFA draws HLA-DRB5, DRB6 and DRB1 force-directed. An edge
skips a stretch of GRCh38, and the large loop is sequence that GRCh38 lacks:

![The MHC class II DRB region, force-directed](../img/mhc_force.png)

A slice of an E. coli minigraph is anchored on K-12 and labelled with K-12's
genes:

![An E. coli minigraph slice, force-directed with K-12's genes](../img/ecoli_genes.png)

The tube map draws five E. coli strains through a pggb graph:

![The pggb E. coli subgraph as a tube map](../img/tube_map.png)

BandageJS also opens the de novo assembly graphs that Bandage draws, coloured
per contig:

![A 64-contig assembly graph, force-directed](../img/assembly_graph.png)

The genes in these figures were read automatically from JBrowse hubs on
jbrowse.org: the NCBI RefSeq gene track for GRCh38 (hg38) from the hub of the
HPRC assemblies, and the NCBI RefSeq gene track for E. coli K-12 from the GenArk
hub of its assembly, GCF_000005845.2.

## In JBrowse 2

Pangenome graphs also open in JBrowse 2 through
[jbrowse-plugin-graphgenomeviewer](https://github.com/GMOD/jbrowse-plugin-graphgenomeviewer).
Here the KIV-2 repeat sits under the RefSeq genes, a curated annotation and the
HPRC bubbles, and the strip above the graph uses the tracks' genome coordinates:

![The KIV-2 graph as a JBrowse 2 track under gene and annotation tracks](../img/jbrowse_kiv2.png)

JBrowse draws the KIV-2 repeat with one panel per walk. HG00097 has 22 kb more
sequence than GRCh38, HG01960 has 50 kb more and HG00133 has 116 kb more. The
synteny view below aligns HG00133 with GRCh38:

![GRCh38, HG00097, HG01960 and HG00133 through KIV-2, one panel each](../img/jbrowse_kiv2_facet.png)
