# Loading your own data

## GFA

Drag a GFA file (`.gfa` or `.gfa.gz`) onto the page, or choose it in File →
Open. BandageJS loads the whole file, so this suits an assembly graph or a
pangenome graph of one region, like the examples. A whole-genome pangenome is
too large to load whole; index it with gfa-to-tabix as below and open a region
of it.

## GFA tabix walk files

Index the GFA once with [gfa-to-tabix](https://github.com/GMOD/gfa-to-tabix),
naming the genome whose coordinates you will search by:

```console
gfa-to-tabix graph.gfa --walks --refs GRCh38 -o graph
```

Host `graph.GRCh38.walks.gz` and its `.idx` directory on a server that answers
range requests and allows cross-origin reads, such as Amazon S3, then paste the
`.walks.gz` url into File → Open and type a region such as
`chr6:160,614,798-160,647,758`. BandageJS downloads only that region.

The HPRC release 2 human pangenome is hosted already:
[open LPA from it](https://gmod.org/BandageJS/demo/#spec=%7B%22data%22%3A%7B%22url%22%3A%22https%3A%2F%2Fjbrowse.org%2Fdemos%2Fhprc%2Fhprc-v2.1-mc-grch38-f8.GRCh38.walks.gz%22%2C%22format%22%3A%7B%22type%22%3A%22walks%22%7D%2C%22region%22%3A%22chr6%3A160614797-160647758%22%2C%22haplotypes%22%3A%5B%22HG00097%22%2C%22HG00133%22%5D%7D%7D).
[Walk files](walk-files.md) covers these steps with screenshots.

## gbz-base databases

A [gbz-base](https://github.com/jltsiren/gbz-base) database (`.gbz.db`) opens
the same way as a walk file: paste its url into File → Open and type a region.
