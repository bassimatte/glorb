# GLORB discovery and release checks

The public site is served from `docs/`. Keep its description, JSON-LD, README and both text guides consistent when presets, playback or export behaviour changes. The guides are plain text conventions for readers and crawlers. Search engines decide what to index and cite.

## Repository profile proposed for release

GitHub applies these fields to the entire repository. Review and apply them separately when publishing.

- **Description** — Free, open-source procedural sound generator and real-time browser synthesizer. Create game effects, interface sounds and ambient textures with local WAV export.
- **Website** — https://bassimatte.github.io/glorb/
- **Topics** — `procedural-audio`, `sound-generator`, `sound-effects`, `sound-design`, `generative-audio`, `generative-music`, `web-audio-api`, `audio-synthesis`, `synthesizer`, `game-audio`, `creative-coding`, `audio-programming`, `chiptune`, `ambient-music`, `browser-synthesizer`

## Verification

1. Run `python -m unittest test_discovery` and `python tests/check_referrals.py` with Playwright and Chromium. The browser test substitutes a local tracker and never reports visits. To also check the real tracker, supply a downloaded copy of https://cloud.umami.is/script.js as the first argument. Requests stay intercepted.
2. Run `python -m http.server 8080 --directory docs`. Check the player and both text files, including their links. The preview serves these files from its root. Absolute public URLs in the guides point to the eventual Pages release.
3. On release, check HTTP 200 responses for the [player](https://bassimatte.github.io/glorb/), [overview](https://bassimatte.github.io/glorb/llms.txt) and [full guide](https://bassimatte.github.io/glorb/llms-full.txt). Verify the canonical URL, unrestricted robots headers, visible description and JSON-LD in the served HTML.
4. The parent site manages [robots.txt](https://bassimatte.github.io/robots.txt) and [sitemap.xml](https://bassimatte.github.io/sitemap.xml). Verify the player remains crawlable and listed there. A project-level robots file cannot control the domain. Check indexing in Search Console after publication.

## Reading Umami

Filter by the `glorb` tag and the `glorb_ai_referral` event, then group by `source`. Values are `chatgpt`, `claude`, `perplexity`, `gemini` and `copilot`. Count one event per qualifying page load. Compare trends across equal periods. Referrer suppression, privacy preferences and blocking can hide visits. Reloads can inflate counts. These numbers measure attributable arrivals, not citations, unique people or training usage.

The event uses an exact hostname allowlist. It never uses query or fragment hints. The Pages tracker reduces referrers to their origin, omits page queries and fragments and skips loading under Do Not Track or Global Privacy Control. Self-hosted and development copies do not track visits.

### Generation and support reports

Both `glorb_generation_started` and `glorb_generation_completed` retain the preset and store the three other dimensions in `settings`, in playback/duration/quality order. For example, `arp/short/high` is an arpeggiated short generation at high quality. Split by slash to compare with the three historical properties. Attempts, completions, failures and playback remain separate.

Count prompt clicks with `glorb_support_link_opened` filtered to `source=prompt` across all dates. The redundant `glorb_support_action` with `action=opened` is retired. Other prompt actions are unchanged. Run `node --test test_umami_payloads.mjs` for offline checks.

## Editing the knowledge base

Edit the guide text in `build_guides.py`. The catalogue takes its preset names and descriptions from `docs/index.html`. Run `python build_guides.py` and commit the generated pages in `docs/` with the source. GitHub Pages serves them directly. Search is optional, and the complete catalogue and FAQ remain in the HTML without JavaScript.

Run `python -m unittest test_discovery` and `python tests/check_guides.py` before publishing. The browser check tests mobile and desktop widths, all preset links and an actual WAV export. Preserve the existing MIT license and link to the [portfolio standard](https://github.com/bassimatte/bassimatte.github.io/blob/main/SOFTWARE-LICENSING.md) when explaining its scope.

## Sound recipes, audio and sitemap

Edit the five pairs of recipes in `sound_guides.py`. Each primary recipe supplies both the settings in its player link and the input to the browser worker for a recorded example. The example uses a fixed seed. The player generates a new take each time, so sharing settings does not reproduce the recording exactly.

To refresh the examples after changing primary settings or synthesis, run `python render_demos.py` with Node.js and FFmpeg (libmp3lame) installed. This runs the actual worker in a local Node context, fades the edges, adjusts the listening level and encodes preview MP3s. The site uses the amplitude envelopes in `demo_peaks.json` for waveform illustrations. The player continues to export WAVs and ZIPs. Commit the regenerated files with the recipes.

Run `python build_guides.py` to rebuild the HTML and `docs/sitemap.xml`. After publishing to Pages, submit https://bassimatte.github.io/glorb/sitemap.xml to search engines or reference it from the parent site's robots.txt. The sitemap covers the player and ten guides. Exclude recipe fragments because they configure the same player.
