# Publish a game or contribute an improvement

## Submit a new game

1. Open [Creator Studio](https://oggames.orendrix.com/studio/) to remix Star Skipper or start with your own project. Keep copyright notices, the license and a note of changes on a remix.
2. Publish the source in a public GitHub repository. Include a recognized open-source license and a README with how to run, test and contribute. List code, music, art and design contributors, their roles and the asset licenses. Use only material you have the rights to publish.
3. Deploy a free browser build to your own HTTPS origin. For Cloudflare Pages, import the repository and point it at your static output directory. Verify on a phone and desktop before submitting.
4. Open the [submission form](https://oggames.orendrix.com/#submit). Review the listing and create the prepared GitHub issue. Alternatively, append the generated JSON object to [community.json](community.json) in a fork and open a pull request targeting **og-games**. Only approved entries appear on the live storefront. Never include credentials, contact lists, private URLs or private personal details.

## Improve an existing game

Open the listing's source link. Check the project's contribution rules, fork it and make a branch. Include a short reason, reproduction steps and device test results in your pull request. Send game changes to that game's repository. For Star Skipper or the store target **og-games** in this repository. Request credits for yourself and co-creators by public name or handle, with their permission.

## Review checklist for maintainers

- Confirm the source repository, provenance, license and build. Check that the hosted release matches the reviewed code, plays for free and does not require an unexpected sign-in, payment or installation. Test on real devices where available. Require disclosure of mature content, permissions, data collection and online chat.
- Check dependencies, third-party media notices, creator names and collaborator credits. Preserve previous credits on a remix. Verify that the submitter has permission to list the game. Decline misattribution and unauthorized copies.
- Keep games isolated from the store. Review third-party hosts, redirects and permissions. Never execute submission code on the store origin or in a privileged workflow. For cover art, use a pinned raw.githubusercontent.com PNG, JPG or WebP from a reviewed repository.
- Run `node --test test-store.mjs test-player.mjs` in this directory and inspect the complete diff. Merge to the **og-games** branch only. Refresh the live store after caching and verify Play, GitHub and credits. Recheck changes of ownership or destination. Remove unsafe or unavailable entries.
- Use [issues](https://github.com/tituspaine/tituspaine/issues) with the prefix **[OG Games]** for corrections, credit changes and broken listings. Report sensitive concerns privately to contact@tituspaine.com.
