# Changelog

Changes to the connector itself (its lookups and its listing). Changes to the data are dated at https://fairswipe.co/data/surcharge-laws/changelog.

## npm package 1.1.0 (December 2026)

- The package reads the newest data from fairswipe.co, so its answers stay current without a new package. The copy inside it is the backup, and `FAIRSWIPE_OFFLINE=1` keeps it off the network.

## 1.0.0 (December 2026)

- First public release: six read-only lookups, served at https://mcp.fairswipe.co/mcp.
- Every answer carries its source link, last-verified date, the dataset's version and DOI, and a link to the page on fairswipe.co.
