# Gematria Workbench

Canonical entry: https://armanhastings.com/gematria/

The workbench front end is in workbench/. The unchanged daily-report page/controller reads the existing public report API and RSS feed on the Notebook report Site. That service retains its protected publisher and schedule.

The public Research Edition Site remains a compatibility origin for earlier bookmarks and browser-local notes. It serves the same workbench snapshot; copy future UI changes from the canonical workbench source and deploy the matching snapshot through Sites. Never silently migrate notebook storage between origins.

The sources tool starts empty and reads only visitor-chosen text/JSON. Private source libraries, captures, browser records and credentials are excluded. Desktop ZIP uses an explicit source whitelist and a synthetic fixture. Payments remain off. WordNet notice and per-source attribution must remain with the lookup.

Maintainable lookup source and tests: tools/gematria. Run npm test there; npm run build regenerates the lookup bundle. Source-search modules remain readable under workbench/sources. The 16 inherited readability/controller tests plus eight source-search checks run against the actual canonical runtime.
