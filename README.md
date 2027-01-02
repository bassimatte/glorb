# GLORB

**GLORB** is a free, open-source procedural sound generator and real-time browser synthesizer by Matteo Bassi. Make game sound effects, interface tones and ambient textures with 28 presets, then export WAV files. Audio is synthesized on your device. No account or installation is required.

[Open GLORB](https://bassimatte.github.io/glorb/) · [Player guide](docs/llms-full.txt) · [Short overview](docs/llms.txt) · [Sound examples](https://freesound.org/people/bassimat/packs/45732/)

For a quick start, try **Retro** with **Groove** for a game cue or **Underwater** with **Continuous** for ambience. Press **Generate** to audition a take. Save the WAV to keep that exact sound. Share links carry settings and can produce different variations.

---

## Sound recipes and audio examples

- [Free game sound effect generator](https://bassimatte.github.io/glorb/game-sound-generator/) — Bumper rush and Clockwork gate
- [8-bit sound generator](https://bassimatte.github.io/glorb/8-bit-sound-generator/) — Pixel sprint and Moonlit cartridge
- [Ambient sound generator](https://bassimatte.github.io/glorb/ambient-sound-generator/) — Rain at dusk and Below the pier
- [Sci-fi sound generator](https://bassimatte.github.io/glorb/sci-fi-sound-generator/) — Orbital bursts and Reactor pulse
- [UI sound generator](https://bassimatte.github.io/glorb/ui-sound-generator/) — Seven interface cues and Tap sequence

## Player guides

- [Your first sound](https://bassimatte.github.io/glorb/getting-started/)
- [Preset catalogue](https://bassimatte.github.io/glorb/presets/)
- [How GLORB makes sound](https://bassimatte.github.io/glorb/technical/)
- [Frequently asked questions](https://bassimatte.github.io/glorb/faq/)
- [Software and audio rights](https://bassimatte.github.io/glorb/licensing/)

## What you hear

Glorb combines **3 playback modes** with **28 sound-source presets**. Choose how events are arranged, then choose what they sound like; every combination is generated procedurally.

- **abstract blips and blops** that chirp, sweep and pop like a living circuit board
- **8-bit chiptune melodies** — square waves stepping through arpeggios with a crisp retro bite
- **rain, fire and insects** — procedural ambient textures that breathe and shift
- **sci-fi effects** — laser shots, warp drives, energy shields and matter transporters
- **deep bass hits** — 808 kicks with falling pitch, subsonic thuds and growling harmonics
- **metallic bells** — tubular bells, marimbas, singing bowls and Balinese gamelan gongs
- **lo-fi nostalgia** — vinyl crackle, cassette hiss, tape dropout and power-line buzz
- **dial-up modem** screech — DTMF tones, FSK handshakes, the full connect sequence
- **generative arpeggios** stepping through minor, pentatonic and modal scales
- **digital glitch** — bit-crushed aliasing, grain stutter, buffer freeze and DC spikes
- **horror textures** — tremolo drones, eerie sweeps, ghost whispers and jump scares
- **underwater soundscapes** — sonar pings, bubble streams and hydrophone hiss
- **foley and haptics** — footsteps, paper rustle, clicks, taps and motor rumble

Three knobs — **⚡ Energy**, **☀ Brightness** and **🌀 Chaos** — shape the density, tone and texture of every render in real time.

---

## Playback modes

| Mode | Description |
|---|---|
| **Continuous** | Free-running generative soundscape with organic timing |
| **Arp** | Arpeggiated events with scale, root, waveform, and BPM controls |
| **Groove** | Rhythmically quantised events using five groove templates and adjustable BPM |

## Presets

| Preset | Description |
|---|---|
| **Glorb** | Abstract blip/bloop electronic tones |
| **Retro** | 8-bit chiptune square and pulse waves |
| **Nature** | Rain, fire, insects — procedural ambient textures |
| **Sci-Fi** | Phasers, warp drives, laser bursts |
| **Haptic** | Tactile vibration pulses and clicks |
| **Radio** | AM/FM static, morse, transmission artefacts |
| **UI Pack** | Notification pings, confirm tones, interface clicks |
| **Foley** | Footsteps, paper, keys, everyday impacts |
| **Underwater** | Sonar pings, bubble trains, deep pressure tones |
| **Weather** | Thunder, lightning crackle, rain layers |
| **Bell** | Marimba, tubular bells, resonant metal |
| **Bass** | Deep sub-bass pulses and 808-style hits |
| **Glitch** | Buffer corruption, bit-crush, digital stutter |
| **Pinball** | Flippers, bumpers, drain, mechanical clicks |
| **Horror** | Dissonant drones, breath, reversed tails |
| **Granular** | Scattered grain clouds across noise and pitch |
| **Lo-Fi** | Vinyl crackle, tape wow/flutter, telephone bandwidth |
| **Modem** | DTMF tones, FSK handshake, connect screech |
| **Insects** | Crickets, cicadas, grasshoppers, water bugs |
| **Gamelan** | Inharmonic metal bars, detuned pairs, gong resonance |
| **Glass** | Brittle shards, singing rims, crystalline resonances |
| **Clockwork** | Ticks, ratchets, springs, tiny mechanisms |
| **Creature** | Imaginary chirps, calls, growls, breath |
| **Cat** | Meows, mewls, trills, purrs, hisses |
| **Birds** | Peeps, whistles, trills, warbles, calls |
| **Electricity** | Arcs, transformer hum, relays, rising charge |
| **Cave** | Drips, stones, subterranean wind, deep rumbles |
| **Synth** | Dedicated triangle, saw, or square oscillator voice for Arp playback |

---

## Synthesis engine

- **FM synthesis** — frequency modulation for metallic, bell, sci-fi timbres
- **Additive harmonics** — stacked partials with individual envelopes
- **Subtractive synthesis** — Butterworth bandpass/lowpass filtered noise
- **Granular synthesis** — stochastic grain clouds scattered in time and pitch
- **Physical modelling** — mass-spring-damper resonators for bells and impacts
- **Karplus-Strong** — delay-line feedback for plucked string sounds
- **PolyBLEP** — bandlimited square/pulse waves (no aliasing)
- **TPDF dithering** — triangular noise before quantisation
- **Lookahead limiter** — true-peak limiting with 5ms lookahead + release

---

## Parameter knobs

Three real-time knobs shape every mode:

| Knob | Effect |
|---|---|
| **⚡ Energy** | Low = sparse/slow, High = dense/rapid |
| **☀ Brightness** | Low = dark/muffled, High = bright/sharp |
| **🌀 Chaos** | Low = clean/ordered, High = saturated/glitchy |

Moving a knob triggers a preview after 900 ms of inactivity. Selecting a preset
also previews it, crossfading if audio is playing. Previews are two-second
stereo WAVs (22.05 kHz, 16-bit). Duration and quality changes alone do not
render audio. Press **Generate** to create a new full-quality take, then
**Save** to download it. Automatic previews cannot be saved as full renders.

---

## Web interface

For the same browser player as GitHub Pages, run `python -m http.server 8080 --directory docs` and open [localhost:8080](http://localhost:8080/).

### Optional Flask server

```bash
pip install -r requirements-server.txt
python server.py
```

Open **http://localhost:5000**

Features: independent playback-mode and preset selection, extended Arp and Groove controls, 6 colour themes, live waveform, 7 audio-reactive background visualisers (Dots, Wave, Particles, Rings, Matrix, Blobs, None), loop playback, WAV download, and shareable URLs that preserve player settings.

---

## CLI

```bash
python main.py              # 10s, high quality → blipblop.wav
python main.py -d 30        # 30s output
python main.py -q studio    # 48kHz / 24-bit
python main.py --play       # render and play immediately
python main.py --list       # list playback modes and presets
```

### Quality presets

| Flag | Sample rate | Bit depth |
|---|---|---|
| `standard` | 44 100 Hz | 16-bit PCM |
| `high` *(default)* | 44 100 Hz | 24-bit PCM |
| `studio` | 48 000 Hz | 24-bit PCM |
| `float` | 44 100 Hz | 32-bit float |

---

## Batch renderer (`generate.py`)

Generate audio files for one, several, or all 28 standalone renderers — with optional Freesound bulk-upload XLSX:

```bash
# Single mode
python generate.py --mode glorb

# Multiple modes
python generate.py --mode glorb retro insects modem

# Show the playback-mode and preset catalog
python generate.py --list

# All modes, 60 s each, studio quality
python generate.py --all --duration 60 --quality studio

# All modes + generate Freesound bulk XLSX
python generate.py --all --duration 120 --freesound

# Regenerate XLSX only (no re-render)
python generate.py --all --metadata-only --freesound

# Custom knobs and reproducible seed
python generate.py --all --energy 80 --brightness 30 --chaos 70 --seed 42
```

### Options

| Flag | Default | Description |
|---|---|---|
| `--mode MODE [...]` | — | Mode(s) to render |
| `--all` | — | Render all 28 modes |
| `--duration SECS` | 30 | Duration in seconds |
| `--quality PRESET` | high | `standard` / `high` / `studio` / `float` |
| `--energy 0-100` | 50 | Event density knob |
| `--brightness 0-100` | 50 | Frequency balance knob |
| `--chaos 0-100` | 50 | Saturation/wobble knob |
| `--output-dir DIR` | `exports/glorb` | Output folder |
| `--freesound` | off | Generate `freesound_bulk.xlsx` |
| `--metadata-only` | off | XLSX only, skip rendering |
| `--seed N` | random | Fix seed for reproducible output |
| `--list` | — | List playback modes and presets, then exit |

Output files are named `Glorb_<mode>.wav`. The XLSX matches the [Freesound bulk describe](https://freesound.org/home/describe/) template.

---

## Screenshots

![Glorb UI with yellow particles background](screenshots/main%20ui%20-%20yellow%20particles.png)

---

## Installation

```bash
git clone https://github.com/bassimatte/glorb.git
cd glorb
pip install numpy sounddevice soundfile scipy flask flask-cors
```

---

## Deployment

The [public player](https://bassimatte.github.io/glorb/) runs from the static `docs/` directory on GitHub Pages. It uses no remote audio API. The web duration limit is 120 seconds. See [discovery and release checks](DISCOVERY.md) for metadata, crawler access and referral reporting.

### Optional Python hosting

- The hosted duration limit defaults to 120 seconds when `RAILWAY_PROJECT_ID`
  is present and 300 seconds locally. `GLORB_MAX_DURATION` overrides either
  default. The Flask slider follows the backend limit. GitHub Pages allows 120 seconds.
- For installations using Python, a JSON boolean
  `preview: true` on `POST /generate` overrides duration and quality. The
  engine synthesizes at 44.1 kHz and downsamples with an anti-aliasing filter.

### Error reporting

The official GitHub Pages player at https://bassimatte.github.io/glorb/
(including index.html) reports to matteo-bassi/glorb in the production
environment using its public browser DSN. Embedded copies on other hosts
and unconfigured previews stay off. Automatic reports use the displayed
commit when available and glorb@pages during startup or offline.

For optional dev reporting, enable IP scrubbing in the target project.
Set `GLORB_SENTRY_DSN` to its **public browser DSN** in the server
environment. Never supply an auth token, a DSN containing a secret or
another application's project key.

- For the static player, run `python dev_preview.py` from the dev checkout
  and open http://127.0.0.1:3000/. Use `PORT` to change the port. The
  preview reads the actual Git branch and commit. A plain file server
  leaves reporting off.
- For Flask, supply `GITHUB_BRANCH=dev` and `GITHUB_SHA` with the deployed
  commit. Railway's Git branch and SHA take precedence when available.
  Reporting requires a valid dev configuration. Unset the DSN and restart
  to turn it off.

The SDK is integrity-pinned. Do Not Track and Global Privacy Control disable
both automatic reporting and **Settings → Report a problem**. The first 12
non-cancellation errors per page can include a workflow category, release,
error type, first-party source locations, up to four recent action names,
playback mode, Live state and quality. Reports exclude raw messages, audio,
preset names, shared URLs and user identifiers. No replay or tracing runs.
Sentry receives normal browser network metadata and may derive approximate location before IP scrubbing. A manual report sends the
description the user chooses to submit. Failed submissions retain the text
for retry.

Run the browser checks with Playwright and Chromium. Tests intercept the
SDK and all event deliveries, including a failed submission and retry.

```sh
curl -fsSL https://browser.sentry-cdn.com/9.47.0/bundle.min.js -o /tmp/glorb-sentry.js
python tests/check_reporting.py /tmp/glorb-sentry.js
python -m unittest test_reporting
```

### Live playback

Open the player over HTTPS or localhost and choose **Live**. Audio runs
until you stop it or leave the page. Adjust Energy, Brightness and Chaos
while listening. The worklet smooths level, filter and drive changes, and
the worker applies the new settings to future events. Changing the preset,
playback mode, pattern or tempo starts a new sequence after the short queue
of already rendered blocks (about 0.19 seconds at 44.1 kHz). The visualizer can
open and close without restarting the music.

**Export WAV** renders a fresh take with the current settings, duration
and quality while Live keeps playing. It does not record your performance.
Continuous UI Pack exports seven WAVs as a ZIP. Live playback and live
export use only the browser. If Live is unavailable, use **Generate**.

The worker synthesizes one event at a time and sends stereo samples
directly to an AudioWorklet through a MessageChannel. Four reusable
2,048-frame blocks occupy 64 KiB in total. Event buffers, any previous
generated take and file exports use additional memory. Live keeps no
history, so longer listening sessions need no larger playback buffer.
On slow devices, heavy synthesis or concurrent export can cause dropouts.

Run `node tests/check_stream.cjs` for all 84 live combinations and
`python tests/check_live.py` for Chromium playback, controls, exports,
restart and unavailable-worklet handling. Pass a running local Flask URL
with a trailing slash to the latter to test the Flask player.

### Browser synthesis

Both web players render all 28 presets locally in Continuous, Arp and Groove.
Serve `docs/` over HTTP with `python -m http.server 8080 --directory docs`
or run Flask. The player still needs access to its static files. Previews and
exports run in a Web Worker. Flask retains a Python fallback. The static
player reports local rendering failures and makes no audio API requests. Cancelling a preview terminates its worker.

Arp plays eighth notes at a random or selected tempo. Choosing a scale,
root or waveform switches to Synth. Changing only the tempo keeps the
current preset and retriggers its own sounds. Groove
uses five four-beat patterns with accents. Share links include playback
settings and old `#m=arp` links select Synth with Arp. Continuous UI Pack
exports seven individual WAVs in a ZIP. Sequenced UI Pack exports one WAV.

`docs/engine/router.js` selects the engine. `worker.js` synthesizes a full
take in memory using seeded oscillators, envelopes, echo, stereo delay,
limiting and normalization. It encodes 16/24-bit PCM with triangular dither
or 32-bit float. These are new interpretations of the Python presets, with
different filtering and spatial effects. Long renders use device memory.
Pass an integer `seed` in the worker request for repeatable test output.
The UI chooses a fresh seed for every take. Run `python tests/check_engine.py`
with Playwright and Chromium to check offline generation and WAV formats.
Run `node tests/check_advanced.cjs` to check weighted voice selections at
preview and export sample rates and verify sequencer timing.

### Optional Python API startup

`railway.json` configures one replica, Serverless sleep and restart on failure.
Use the GitHub Pages URL for the public UI. Opening the Flask URL directly
necessarily wakes the backend to serve HTML. Avoid external keep-alive checks.

The following applies only if an operator sets `GLORB_API_BASE` in
`docs/index.html` to an explicit Python API origin. The default is empty.
After five minutes without a successful
request, the next audio action checks readiness again. This client-side interval
does not control Railway's sleep timer. The wakeup indicator appears after 1.2 s.
Only readiness GETs retry (three attempts maximum, ten seconds each, with
one- and two-second backoffs). Failed renders require an explicit retry.

After deployment, verify the effective Serverless setting and idle periods in
Railway. Compare first and repeat renders in the browser Network panel.
The browser's `glorb-server-ready` performance measure records readiness latency
including retries, excluding synthesis. Run `python tests/check_wakeup.py`
with Playwright and Chromium for the offline browser regression check.

### Optional Python server memory controls

| Environment variable | Default | Effect |
|---|---|---|
| `GLORB_MEMORY_TRIM` | `true` | Collect garbage and return unused heap pages after closing long audio responses on Linux with glibc. |
| `GLORB_TRIM_MIN_DURATION` | `10` | Minimum rendered seconds for cleanup. |
| `GLORB_METRICS` | `false` | Log one JSON record per completed audio response with preset, playback, quality, duration, render time, bytes and worker RSS in KiB (null when unavailable). |
| `GLORB_MAX_REQUESTS` | `0` | Docker worker recycling is disabled by default. Set to `250` if memory still grows over time. Recycling the single worker can delay the next request. |
| `GLORB_MAX_REQUESTS_JITTER` | `25` | Maximum random extra requests before recycling when enabled. |

Metrics classify ZIP downloads as exports and requests marked `preview: true` as previews.
Older clients without this flag are counted as ordinary generations.
Render time excludes network transfer. RSS is sampled before rendering and after response
close, not at peak. Compare these readings with Railway's whole-service memory graph.

## Privacy and analytics

The canonical GitHub Pages site uses cookieless [Umami](https://umami.is/) analytics for anonymous, aggregate product statistics. Tracking is restricted to `bassimatte.github.io/glorb`, respects Do Not Track, excludes URL queries and fragments, and is not loaded by local installations, forks, previews, or the optional Flask server. It measures generation attempts and outcomes, playback, ten-second listening engagement, downloads, sharing, and interactions with the optional support request. Custom events use the `glorb_` prefix and the `glorb` tracker tag. On Pages, the tracker strips referrer paths and records a predefined source label for recognized AI referrals. No knob values, URL queries, filenames, audio, exact error messages, or support-usage units are sent.

The public site keeps a private estimate of successful generation and download activity in the browser's `localStorage`. After substantial use it may display a voluntary support request at a natural pause. The request appears at most twice per rolling year, can be postponed for at least 14 days, and includes a permanent opt-out. This local estimate never leaves the browser and never affects access to GLORB.

---

## License

[MIT License](LICENSE) for Glorb's original software. Third-party dependencies and separately licensed materials retain their own license terms.

## Listening guides and FAQs

- [GLORB · Browser](https://bassimatte.github.io/guides/glorb/)

## Bassimat Monitor

The public player sends generation, playback and download events to Umami and Bassimat Monitor. Bassimat Monitor on Cloudflare groups events with a random ID that changes on reload. It records load time, error category and code location, app version, country, browser, device type and referral category. It receives no audio, files, raw error messages or report text. Do Not Track and Global Privacy Control disable tracking.

The player forwards allowlisted events independently of the Umami queue. The tracker uses an integrity pin and the first seven characters of the deployed revision. When updating the tracker, review the new hash before publication. Sentry continues to handle manual problem reports separately.
