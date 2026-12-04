# Changelog

## 0.1.0

The first release. The zip holds the built site, which any static web server can
host.

- Opens a GFA file dropped on the page, or a region of a gfa-to-tabix walk file
  or a gbz-base database by URL, downloading only the blocks under the region
- Force-directed layouts, Bandage's FMMM and stress, and reference-anchored
  ones: anchored, sample rows, walk rows, ordered and tube map
- Highlights walks, marks where they branch, and draws genes on the reference
  from the matching assembly in JBrowse's hubs
- File → Copy link shares the view, and File → Export SVG saves it
- Built on bandage-core 21.0.0
