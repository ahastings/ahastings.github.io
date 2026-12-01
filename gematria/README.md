# Gematria Tide

Canonical entry: https://armanhastings.com/gematria/

## Keep owner and QA visits out of analytics

Before live browser testing, open https://armanhastings.com/gematria/testing/?analytics=off once in every testing browser/profile. Confirm the page says "Excluded", then close or reload previously open Gematria tabs. The loader reads only the local `gematria-tide-analytics-opt-out-v1` flag before loading the existing beacon, so subsequent plain-path Gematria visits stay excluded. The www origin and private windows have separate storage. Prefer local previews; use `?analytics=off` on live test entry URLs as a fail-safe. HTTP-only checks do not run the analytics beacon.

The testing control page has no analytics and is noindex. Removing the exclusion requires its explicit button; an inbound link cannot re-enable counting. Clearing site storage removes the exclusion along with other origin-local data, so reapply it afterward (do not clear notebook storage just to change counting). Storage errors fail closed. DNT/GPC, unlisted/private-workbench paths, localhost, and query/fragment exclusions remain in force. Already-loaded third-party beacons cannot be recalled; old launch counts cannot be cleaned retroactively.

The workbench front end is in workbench/. The unchanged daily-report page/controller reads the existing public report API and RSS feed on the Notebook report Site. That service retains its protected publisher and schedule.

The public Research Edition Site remains a compatibility origin for earlier bookmarks and browser-local notes. It serves the same workbench snapshot; copy future UI changes from the canonical workbench source and deploy the matching snapshot through Sites. Never silently migrate notebook storage between origins.

The sources tool starts empty and reads only visitor-chosen text/JSON. Private source libraries, captures, browser records and credentials are excluded. Desktop ZIP uses an explicit source whitelist and a synthetic fixture. Payments remain off. WordNet notice and per-source attribution must remain with the lookup.

Maintainable lookup source and tests: tools/gematria. Run npm test there; npm run build regenerates the lookup bundle. Source-search modules remain readable under workbench/sources. The 16 inherited readability/controller tests plus eight source-search checks run against the actual canonical runtime.
# Workflow preservation

CSV, PNG and notebook-backup exports open a visible save screen with a persistent file link. PNG has an image preview; CSV/JSON has selectable text and a copy fallback. Exports remain local to the browser. Creating a new export replaces the previous link, allowing a minute for an in-progress previous download to finish; closing the save screen does not discard its file. This also preserves a direct user gesture for saving images prepared asynchronously.

Notebook and source/lookup handoffs use the existing browser-local notebook key and version 1 backup format. Review opens a separate notebook tab so source documents and temporary phrase imports remain loaded in the original tab. Closing or reloading a source tab still clears its documents.

Notebook saves reread the latest records and use Web Locks where available. Other tabs refresh on storage/visibility changes. Stale edits are rejected if the record was changed or removed elsewhere; invalid saved data is left untouched. Browsers without Web Locks use a fresh-read fallback; exact simultaneous writes in those older browsers are not guaranteed to serialize. Backups remain the portable copy of research; different domains and browser profiles have separate storage.

Source search accepts TXT, version 1 gn-documents JSON, and data-only legacy `window.GEMATRIA_CORPUS = JSON;` files (or their plain JSON payload). Legacy scripts are parsed as JSON and never executed. Limits are 10 MB per file/combined, 40 documents, 10,000 pages, and 500,000 characters per page. No private source library is included in this repository.

Number lookup can import a version 1 notebook backup under its existing 1 MB / 20,000 phrase limits. It retains source URLs and up to 600 characters of note context, and recalculates each phrase under the standard selected chart. Original custom calculator rules are described in context rather than silently reused as standard values.

After changes to notebook app/core/store source, run `npm run build` in `tools/gematria` to regenerate the inline notebook runtime and lookup bundle. Tests run with `npm test` from that directory.
