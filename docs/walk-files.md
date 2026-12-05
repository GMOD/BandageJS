# Walk files

- **In:** a pangenome graph as GFA, indexed by
  [gfa-to-tabix](https://github.com/GMOD/gfa-to-tabix) `--walks`
- **Out:** one region of the graph in the browser, with each haplotype's walk
  through it

[gfa-to-tabix](https://github.com/GMOD/gfa-to-tabix) `--walks` indexes every
haplotype's path by reference tile. A cut reads the tiles under the window and
needs no haplotype index. The screenshots cut the KIV-2 repeat in _LPA_ from the
hosted HPRC release 2 walk file.

## 1. Index the graph

```console
gfa-to-tabix graph.gfa --walks --refs GRCh38 -o graph
```

- The run writes `graph.GRCh38.walks.gz` and its directory
  `graph.GRCh38.walks.gz.idx`
- panbandage needs walk format 8, from gfa-to-tabix 5.0 or later, and asks for a
  rebuild of an older file
- A graph shipped as `.gbz` converts first:
  `vg convert -f graph.gbz > graph.gfa`

## 2. Host both files

- Put the `.walks.gz` and its `.idx` side by side under one url
- The server must answer range requests and send `Access-Control-Allow-Origin`,
  as S3 does
- panbandage fetches the tiles under the region by range request, so the 1.5 GB
  HPRC file opens without a download

## 3. Paste the url into Open

Choose File → **Open…**:

![The File menu with Open at the top](../img/tutorial/file_menu.png)

Paste the `.walks.gz` url under **From a url** and press **Open**:

![The Open dialog with a walk file url pasted](../img/tutorial/open_url.png)

## 4. Choose the region and haplotypes

panbandage recognises the `.walks.gz` name and opens the cut dialog. Once it
reads the file's header, the dialog lists the reference samples under the walk
file field.

![The cut dialog filled in for chr6:160,614,798-160,647,758 and four HPRC samples](../img/tutorial/cut_dialog.png)

- **Reference sample:** leave empty to use the file's first, here GRCh38
- **Region:** 1-based and closed, on the reference, as JBrowse writes it
- **Haplotypes:** sample names, comma separated; empty keeps every one

**Cut** draws the region. Where the region holds too many nodes, the error
message gives a window size that fits.

## 5. Read the graph

![The KIV-2 cut drawn force-directed, coloured by GRCh38 position](../img/tutorial/cut_graph.png)

- Colour runs along the GRCh38 path, red to purple; dark grey nodes lie off it
- Gold rings mark RefSeq exons, read for the reference genome panbandage matched
- The dark grey loops lie off the GRCh38 path: KIV-2 copies GRCh38 lacks
- Hollow loops are nodes not shown: a long walk's steps off the reference that
  the cut did not load, each labelled with its length

## 6. Compare the haplotypes

Under Layout → **Walk rows**, panbandage draws each walk as a bar as long as the
haplotype's bp:

![Walk rows for GRCh38 and eight HPRC haplotypes across LPA](../img/tutorial/cut_rows.png)

- Coloured stretches follow the reference; dark stretches are sequence GRCh38
  lacks
- The label after each bar gives the walk's length and its difference from the
  reference: HG00133#1 runs about 116 kb longer than GRCh38's 33 kb
- A haplotype with no step in the window has no walk in the cut. The file's
  departure records name where it leaves the reference and where it rejoins, and
  panbandage draws a hairline under that stretch of the reference's bar, read as
  `no step on GRCh38 across 54 kb · 120 kb of its own`
- `placement choice` after a readout marks a departure with an end on a node
  GRCh38 passes more than once, as in a collapsed repeat: which pass the walk
  takes there is the file writer's choice
- [The user guide](guide.md#highlighting-haplotypes) covers highlighting walks
  and panels

## 7. Share the cut

The address holds the whole cut in its spec, so File → **Copy link** shares it:

```json
{
  "data": {
    "url": "https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz",
    "format": { "type": "walks" },
    "region": "chr6:160614797-160647758",
    "haplotypes": ["HG00097", "HG00133", "HG01123", "HG02055"]
  },
  "layout": { "mode": "walkrows" }
}
```

A link to your own file holds its url. [The user guide](guide.md#links) lists
what else a spec states.

## Abridged walks

- gfa-to-tabix moves the costliest walks of a costly tile, usually a satellite
  array, into detail rows that a window read skips
- panbandage reads such a walk's steps on the reference, and each run of its
  steps off the reference as one placeholder of the run's bp, which a node
  layout draws hollow
- The Haplotypes menu lists each as a block that gives the bp its placeholders
  stand for as `off the reference not loaded`, in the words gfa-tabix's
  `abridgedText` gives every reader
- Clicking the block, or **Load its steps** on a selected walk row, cuts again
  with the walk read in full
- A highlighted walk is read in full, since panbandage needs its steps to draw
  the highlight. One that would take the cut past its budgets stays abridged,
  with a notice
- `expand=` in the address lists the walks read in full. The budgets still
  apply, so a click that expands past them fails as a too-wide window does

## Links drawn

- A cut draws the links its shown haplotypes walk
- Haplotypes → **Links drawn** → **Taken by any haplotype between the nodes
  shown** cuts again and adds the links other haplotypes of the file take
  between those nodes. With link thickness by walks they key as `0 walks`
- `links=between` in the address holds the choice. The JBrowse graph plugin and
  ggbandage have the same setting, with the same default

[@gmod/gfa-tabix](https://github.com/GMOD/gfa-tabix-js) reads the files.
