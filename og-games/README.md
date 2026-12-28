# OG Games

[Free browser games](https://oggames.orendrix.com/) · [Creator Studio](https://oggames.orendrix.com/studio/) · [Submit a game](https://oggames.orendrix.com/#submit)

This project lives in the **og-games** branch, inside **og-games/**. Make pull requests against that branch. The surrounding profile repository and its default branch have separate uses.

| Play | Source | Credits |
|---|---|---|
| [Biker Lite](https://bikerlite.com/) | [LiteBike](https://github.com/tituspaine/LiteBike) | Titus Paine and [libraries and fonts](https://bikerlite.com/licenses.txt) |
| [COW Mobile · 18+](https://cow-mobile.tituspainework.workers.dev/) | [COW](https://github.com/tituspaine/COW) | Titus Paine and [asset creators](https://github.com/tituspaine/COW/blob/main/third-party/ASSETS.md) |
| [Star Skipper](https://oggames.orendrix.com/star-skipper/) | [Single HTML starter](star-skipper/index.html) | OG Games by Orendrix Group LLC |

## December 28 game releases

[Play the latest games](https://oggames.orendrix.com/#new) · [Browse remixable games](https://oggames.orendrix.com/#remix)

Each game runs on its own origin. Open it in a browser to play, then use Add to Home Screen to keep a shortcut. To clone a source bundle, download the Git file and run `git clone source.bundle game-name` locally. Each release includes the Worker build, installation icons, Apache 2.0 license, credits and tests.

| Game | Source | Creator Studio |
|---|---|---|
| [Twin Tides](https://og-twin-tides.tituspainework.workers.dev/) | [GitHub](https://github.com/tituspaine/og-twin-tides) | [Remix](https://oggames.orendrix.com/studio/#remix/twin-tides) |
| [Cinderline](https://og-cinderline.tituspainework.workers.dev/) | [GitHub](https://github.com/tituspaine/og-cinderline) | [Remix](https://oggames.orendrix.com/studio/#remix/cinderline) |
| [Orbit Salvage](https://og-orbit-salvage.tituspainework.workers.dev/) | [GitHub](https://github.com/tituspaine/og-orbit-salvage) | [Remix](https://oggames.orendrix.com/studio/#remix/orbit-salvage) |
| [Honeyfield](https://og-honeyfield.tituspainework.workers.dev/) | [GitHub](https://github.com/tituspaine/og-honeyfield) | [Remix](https://oggames.orendrix.com/studio/#remix/honeyfield) |
| [Switchyard](https://og-switchyard.tituspainework.workers.dev/) | [GitHub](https://github.com/tituspaine/og-switchyard) | [Remix](https://oggames.orendrix.com/studio/#remix/switchyard) |
| [Glassworks](https://og-glassworks.tituspainework.workers.dev/) | [GitHub](https://github.com/tituspaine/og-glassworks) | [Remix](https://oggames.orendrix.com/studio/#remix/glassworks) |
| [Harbor Kitchen](https://og-harbor-kitchen.tituspainework.workers.dev/) | [GitHub](https://github.com/tituspaine/og-harbor-kitchen) | [Remix](https://oggames.orendrix.com/studio/#remix/harbor-kitchen) |
| [Summit Siege](https://og-summit-siege.tituspainework.workers.dev/) | [GitHub](https://github.com/tituspaine/og-summit-siege) | [Remix](https://oggames.orendrix.com/studio/#remix/summit-siege) |
| [Deep Drill](https://og-deep-drill.tituspainework.workers.dev/) | [Git and ZIP](https://og-deep-drill.tituspainework.workers.dev/source/) | [Remix](https://oggames.orendrix.com/studio/#remix/deep-drill) |
| [Cloudcap](https://og-cloudcap.tituspainework.workers.dev/) | [Git and ZIP](https://og-cloudcap.tituspainework.workers.dev/source/) | [Remix](https://oggames.orendrix.com/studio/#remix/cloudcap) |
| [Inkbound](https://og-inkbound.tituspainework.workers.dev/) | [Git and ZIP](https://og-inkbound.tituspainework.workers.dev/source/) | [Remix](https://oggames.orendrix.com/studio/#remix/inkbound) |
| [Fairwind](https://og-fairwind.tituspainework.workers.dev/) | [Git and ZIP](https://og-fairwind.tituspainework.workers.dev/source/) | [Remix](https://oggames.orendrix.com/studio/#remix/fairwind) |
| [Velvet Break](https://og-velvet-break.tituspainework.workers.dev/) | [Git and ZIP](https://og-velvet-break.tituspainework.workers.dev/source/) | [Remix](https://oggames.orendrix.com/studio/#remix/velvet-break) |
| [Snowline](https://og-snowline.tituspainework.workers.dev/) | [Git and ZIP](https://og-snowline.tituspainework.workers.dev/source/) | [Remix](https://oggames.orendrix.com/studio/#remix/snowline) |
| [Pressroom](https://og-pressroom.tituspainework.workers.dev/) | [Git and ZIP](https://og-pressroom.tituspainework.workers.dev/source/) | [Remix](https://oggames.orendrix.com/studio/#remix/pressroom) |
| [Clean Sheet](https://og-clean-sheet.tituspainework.workers.dev/) | [Git and ZIP](https://og-clean-sheet.tituspainework.workers.dev/source/) | [Remix](https://oggames.orendrix.com/studio/#remix/clean-sheet) |

## Permanent collections

Each release has a permanent collection link alongside its own `#game/<id>` link. Use the collection with search and genre filters to narrow down what to play.

- [OG Originals](https://oggames.orendrix.com/#collection/originals) features games developed by the OG Games team.
- [OG Classics](https://oggames.orendrix.com/#collection/classics) preserves authorized open-source editions of older games.
- [OG Reimagined](https://oggames.orendrix.com/#collection/reimagined) features original takes on familiar arcade mechanics.
- [OG Community](https://oggames.orendrix.com/#collection/community) features independently maintained games from contributors.

## Build with us

Read [CONTRIBUTING.md](CONTRIBUTING.md) for review and credit requirements. The store loads accepted listings from [community.json](community.json) using the Worker. The original three games are bundled so a catalog outage cannot remove them. Only maintainers approve additions. Guest saves and studio drafts stay in browser storage. A private player profile syncs bookmarks. Orendrix handles project connections separately. Creator Studio can push a single HTML file to a new review branch using a short-lived fine-grained token restricted to a chosen repository. The default branch is untouched. This optional path contacts api.github.com directly from the browser. The token is cleared on push or dialog close. Use the GitHub site for token-free uploads and multi-file projects.

## Run locally

From this folder, run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000. The static preview supports play, local bookmarks and editing. Run `node --test test-player.mjs test-store.mjs` with Node 24 to test the backend and listing rules. Profile operations require a Worker with a D1 binding. The production handler restricts requests to the live origin.

## Operations

- Worker `og-games` serves only community.json, index.html, app.webmanifest, store.css, store.js, sw.js, icons.js, listing.js, and the assets, star-skipper and studio directories. Use the Workers static assets upload API, HTML handling none, run_worker_first true and a binding named ASSETS. Upload worker.mjs as the entry point and player.mjs as its module.
- Apply schema.sql to the dedicated D1 database and bind it as DB. Use a LIMITER rate limit binding, 30 operations per minute by path and hashed address. Never put tokens in this repository.
- Preserve the sandbox, CSP and response headers in worker.mjs. When updating the inline starter game, refresh the SHA-256 script digest in worker.mjs and change the cache version in sw.js. The isolated preview is the only page that allows user scripts. Never cache account endpoints.
- On a frontend release rebuild the assets and redeploy through Cloudflare. A reviewed community.json merge needs no separate frontend deployment. Allow several minutes for caches to refresh. When shipping catalog changes with the Worker, update the release query in worker.mjs to the new community.json blob SHA prefix to invalidate the prior upstream cache. Ship the matching community.json as a static asset as well. The Worker uses it if the upstream response fails or repeats an obsolete release digest. Include the prior canonical JSON digest in the stale set on each deployment. Update the matching query in store.js, studio/studio.js and sw.js. To remove a listing immediately even on upstream failure, redeploy with the corrected asset and refresh the app cache version.
- A profile key allows access to bookmarks alone. This project stores neither payment credentials nor developer tokens. Stripe hosts checkout. Game accounts, external projects, saved scores and third-party services have their own privacy settings.

## License and credits

Store code and the Star Skipper starter are licensed under [Apache 2.0](LICENSE). DM Sans is distributed under the [SIL Open Font License](assets/OFL.txt). The promotional covers were made with OpenAI image generation and are illustrations. They are not in-game screenshots. The linked games retain their own licenses, marks and asset notices. GitHub and other service marks belong to their owners.

## Creator hub and independent distribution

Open the [Creator Hub](https://oggames.orendrix.com/#creator) to remix a single-file game. Studio stores drafts locally and runs code only in the sandboxed preview. A project imported from GitHub remains separate from the original. The guided AI flow copies a prompt for the player to share. Publishing opens a review branch or a manual publishing guide. Recent games stay on the device and can be cleared from Discover.

Read [community.json](community.json) for individual release URLs, authors and license notes. External editions remain on the original developers’ sites. No affiliation or endorsement is implied. New releases ship independent Git bundles, source ZIPs and plain text code on their own Workers. Studio imports the deployed version from a fixed allowlist. Explicit GitHub imports still read the repository. Keep the release allowlists in listing.js, worker.mjs and studio/studio.js in sync with the game roster. The Just added filter at /#new includes the latest group. The Remixable filter at /#remix opens new drafts in Creator Studio. Surprise me excludes mature listings and favors games the visitor has yet to play. Community submissions still require GitHub. Keep query strings redacted in Worker logs.

The store service worker retains a copy of the last successfully loaded public catalog and the Studio interface after a controlled visit. A banner explains offline results. Requests for private profiles, source imports, credentials and remote services never enter this cache. Offline game availability depends on each game's own origin and browser storage.
