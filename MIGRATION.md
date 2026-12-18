# Moving GLORB audio to GitHub Pages

## Decision

Publish the static player first. Keep Railway available during the transition.
A visitor with the current production page open can still send render requests.
Railway can be retired for the web player once remaining users of the Python
API and direct Flask URL have migrated or accepted the loss of that service.
The CLI and self-hosted Flask server remain usable.

## Railway evidence

Railway reported one GLORB service tracking `main`, no volume and no custom
domain. Its production HTTP counters for the seven days ending
2026-12-18 19:41 UTC showed the following.

| Route | Requests | HTTP response bytes |
|---|---:|---:|
| /generate | 1,074 successful POSTs and 667 OPTIONS | 1,780,907,972 |
| /ping | 148 | 294 |
| /ui-pack-zip | 1 | 235,887 |
| / | 6 | 664,536 |

The generate route accounted for over 99.9% of response bytes across all paths.
These are edge logs, not billable egress or a savings forecast. The counts
cannot distinguish direct API clients from visitors using the old Pages build.
For comparison after rollout, run these RailQL queries over the same length
of time, with a single rollup for the whole interval.

```
http{service=glorb} rollup count by path
http{service=glorb path="/generate"} rollup count by method,http_status
http{service=glorb} rollup sum(tx_bytes) by path
```

## Remaining dependencies

- Serve all of `docs/` together over HTTPS. Live requires AudioWorklet. Generate,
  preview and ZIP require Workers, and playback needs Web Audio decoding.
  Loading new scripts still requires static hosting. This is not an offline cache.
- The empty API origin disables readiness, render and ZIP requests even when
  workers fail. Keep it empty on Pages. GitHub version lookup and public-site
  Umami analytics are independent of synthesis. The version link tracks main.
- Flask serves its own player, worker assets, /ping, /generate, /ui-pack-zip
  and /nature-variants. Pages does not need /nature-variants. Direct Flask
  links and integrations using these routes need separate migration.
- Browser voices and Python voices can sound different. Live export produces
  a new take. A long export still allocates a complete audio file.

## Release and rollback

1. Save the current Pages and Railway revisions and deployment settings.
   Verify the Pages source in repository settings. Railway tracks main, so
   coordinate its auto-deploy before merging. Preserve its working API for
   clients with cached HTML. Avoid updating just the HTML without its workers.
2. Run the tests below. On an actual iPhone and Mac in Safari, tap Live,
   switch presets and tempo, lock and unlock, return from another app, restart,
   and save a WAV and ZIP to Files. Repeat on Android Chrome. Check audible
   output and successful file playback. Mobile emulation cannot verify hardware
   routing, background audio policies or the system download UI.
3. After approval, publish the tested revision at https://bassimatte.github.io/glorb/.
   In a fresh tab and an upgraded tab check the worker URLs under /glorb/engine/,
   Live, Generate, previews, WAV, ZIP and old Arp links. Block the audio API and
   verify that no readiness or render calls are attempted, even on worker failure.
4. Compare a full week of route counts, generation failures and user reports.
   Investigate remaining POSTs and direct traffic before decommissioning.
   Obtain separate approval for Railway shutdown. Document the replacement
   URL for direct users. Recheck the next Railway bill after retirement.
5. For rollback while Railway is still available, restore the previous Pages
   revision with its matching assets. For a narrower fallback, verify API
   health and CORS from Pages, set GLORB_API_BASE in docs/index.html to
   https://glorb-production.up.railway.app and republish. This resumes
   potential Railway charges. Restore the saved backend revision if needed.
   Live remains local in both configurations.

## Repeatable checks

Run from the repository root with Python Playwright, system Chromium and
Playwright WebKit installed. The WebKit test uses iPhone emulation on Linux.
The soak test instruments a temporary copy of the processor and counts empty
queue frames after startup, including transitions. It checks audio clock
progress and excludes intended musical rests. It cannot detect speaker or
driver glitches.

```sh
node tests/check_stream.cjs
python tests/check_live.py
GLORB_BROWSER=webkit python tests/check_live.py
python tests/check_soak.py --seconds 300
python tests/check_engine.py
python tests/check_wakeup.py
```

## Phase 9 validation

- System Chromium 156 on Linux processed 13,254,272 frames at 44.1 kHz
  in 305.14 seconds of wall time during the final isolated run. The queue
  never ran empty after startup. The run covered Clockwork, Synth Arp,
  Groove with WAV export and continuous Nature.
- Earlier runs with concurrent browser tests showed short underruns. The
  final player primes three blocks, keeps queued samples through changes
  and renders continuous Nature in half-second sections. The isolated run
  does not establish dropout-free playback under contention.
- Chromium with Pixel 5 emulation and Playwright WebKit 26.5 with iPhone 13
  emulation passed touch start, playback, visualization, WAV and ZIP export,
  restart, and simulated worklet and worker failures without audio API calls.
  Physical Safari and Android checks remain open.
