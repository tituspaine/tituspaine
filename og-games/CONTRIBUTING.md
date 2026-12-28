# Publish a game or contribute an improvement

## Contribute to the platform

Everyone can play, view the source, offer ideas, report bugs, publish a game and improve other games. To submit changes to the storefront, accounts, connections, Studio, publishing tools or hosting service, meet both milestones.

- Get meaningful improvements merged into **five different games** in the catalog. Several changes to one game count once. Gameplay, accessibility, controls, level design and verified bug fixes can all qualify. Describe the before and after. Formatting churn and credit-only changes do not count.
- Publish **one playable game of your own** in OG Games. It must have a real game loop, an objective, a playable outcome and a retry path. A reviewer must play it and verify the public source, license and your creator role. It counts separately from the five games you improved.

[Check credits or request a review](https://oggames.orendrix.com/#platform) using the GitHub account that authored your work. Provide the listing, public repository, play URL and merged pull requests. Once approved, fork this platform and open a focused pull request. Explain the player or creator impact, include before and after evidence and run `node --test test-*.mjs`. Maintainers review and release changes. Eligibility never grants write, deployment or account access.

### Maintainer review

Use the contributor’s public GitHub numeric ID from their pull requests. Review the diff, confirm the game is still listed, test the relevant build and verify creator status against the repository and public credits. Credit collaborators separately with permission. Add one entry per accepted contribution to [the public record](studio/credits.json) in a maintainer change. Only include publicly attributed data. No tokens, email addresses or player account details.

```json
[
  {"githubId":123,"login":"example","game":"sky","type":"improvement","source":"https://github.com/example/sky","pull":12,"merged":true,"reviewed":true},
  {"githubId":123,"login":"example","game":"river","type":"publication","source":"https://github.com/example/river","play":"https://example.org/river/","creator":true,"playtested":true,"reviewed":true}
]
```

Keep the source and play URL identical to the reviewed entry. Update or revoke stale records if a game changes owners, stops working or disappears. Rebuild the public assets on credit updates. A handle lookup shows progress only. The review uses GitHub's numeric author ID, accepted records on the trusted branch and GitHub's response for each merged pull request. Run `node check-platform.mjs NUMBER` from the trusted default branch. A failed or missing check blocks approval. Never execute submitted code with credentials.

Only the platform owner maintains the eligibility rules, workflows and credit records. The owner can operate the service without contributor credits. Changes confined to community.json or the starter game remain open for review. Check every file on catalog submissions. Mixed changes are platform contributions. All direct pushes and releases remain maintainer operations.


## Start a new OG Games title

Every new first-party game gets its own public repository when development begins. The store holds the listing. A patch, level or feature belongs in the existing game's repository.

From this directory, preview the repository with `node new-game.mjs "Game Title"`. To create it with the authenticated maintainer account, run `node new-game.mjs "Game Title" --create`. This creates a public `tituspaine/og-game-title` repository with a README and the Apache 2.0 license. It never uploads this checkout. If creation is interrupted, check GitHub before retrying. A collaborator contributing their own game can use their own account.

In the game repo, add the source, play instructions, live URL, build and test steps, contributor guide, credits and third-party asset licenses. Publish and verify the game before adding it to the store.

## Submit a new game

1. Open [Creator Studio](https://oggames.orendrix.com/studio/) to remix Star Skipper or start with your own project. Keep copyright notices, the license and a note of changes on a remix.
2. Publish the source in a public GitHub repository. Include a recognized open-source license and a README with how to run, test and contribute. List code, music, art and design contributors, their roles and the asset licenses. Use only material you have the rights to publish.
3. Deploy a free browser build to your own HTTPS origin. For Cloudflare Pages, import the repository and point it at your static output directory. Verify on a phone and desktop before submitting.
4. Open the [submission form](https://oggames.orendrix.com/#submit). Review the listing and create the prepared GitHub issue. Alternatively, append the generated JSON object to [community.json](community.json) in a fork and open a pull request targeting **og-games**. Only approved entries appear on the live storefront. Never include credentials, contact lists, private URLs or private personal details.

## Improve an existing game

Open the listing's source link. Check the project's contribution rules, fork it and make a branch. Include a short reason, reproduction steps and device test results in your pull request. Send game changes to that game's repository. For Star Skipper or the store target **og-games** in this repository. Request credits for yourself and co-creators by public name or handle, with their permission.

## Review checklist for maintainers

After review, assign one optional `collection` value on the accepted entry in `community.json`. An omitted value goes to `community` for independent contributors. Use `originals` for OG Games creations, `classics` for authorized open-source releases of earlier games, or `reimagined` for distinct new designs inspired by familiar mechanics. Other values fail validation. The submission form leaves this choice to maintainers. For a restoration, verify and record permission for the code, game data, media and branding individually with the credits.

- Confirm the source repository, provenance, license and build. Check that the hosted release matches the reviewed code, plays for free and does not require an unexpected sign-in, payment or installation. Test on real devices where available. Require disclosure of mature content, permissions, data collection and online chat.
- Check dependencies, third-party media notices, creator names and collaborator credits. Preserve previous credits on a remix. Verify that the submitter has permission to list the game. Decline misattribution and unauthorized copies.
- Keep games isolated from the store. Review third-party hosts, redirects and permissions. Never execute submission code on the store origin or in a privileged workflow. For cover art, use a pinned raw.githubusercontent.com PNG, JPG or WebP from a reviewed repository. Maintainers can also deploy credited, approved WebP artwork at `/assets/cover-<slug>.webp` with the storefront before listing that path.
- Run `node --test test-store.mjs test-player.mjs` in this directory and inspect the complete diff. Merge to the **og-games** branch only. Refresh the live store after caching and verify Play, GitHub and credits. Recheck changes of ownership or destination. Remove unsafe or unavailable entries.
- Use [issues](https://github.com/tituspaine/tituspaine/issues) with the prefix **[OG Games]** for corrections, credit changes and broken listings. Report sensitive concerns privately to contact@tituspaine.com.
