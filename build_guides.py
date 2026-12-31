"""Generate crawlable GitHub Pages guides using only the standard library."""
import json
import re
from html import escape
from pathlib import Path

from sound_guides import GUIDES

DOCS = Path(__file__).resolve().parent / 'docs'
SITE = 'https://bassimatte.github.io/glorb/'
REPO = 'https://github.com/bassimatte/glorb'
STANDARD = 'https://github.com/bassimatte/bassimatte.github.io/blob/main/SOFTWARE-LICENSING.md'
PAGES = {
    'getting-started': ('Start', 'Your first sound', 'Make a retro game cue, adjust its character and save a WAV in GLORB. All you need is a modern browser.'),
    'presets': ('Presets', 'Preset catalogue', 'Search all 28 GLORB sound sources by name or texture. Choose one to open the player with that source selected.'),
    'technical': ('Engine', 'How GLORB makes sound', 'Follow a sound from the first oscillator to a stereo WAV, or see how Live keeps playing while you change the controls.'),
    'faq': ('FAQ', 'Frequently asked questions', 'Find answers about generating, playing, saving and sharing GLORB sounds, plus browser requirements and troubleshooting.'),
    'licensing': ('Licensing', 'Software and audio rights', 'GLORB’s original software uses the MIT License. Here’s where to check the terms for code, exported audio and separately published recordings.'),
}

START = """
<a class="cta" href="../#m=retro&amp;playback=groove&amp;d=3">Open Retro in Groove →</a>
<h2>01 · Set up a short cue</h2>
<p>The link selects <strong>Retro</strong>, <strong>Groove</strong> and three seconds. From a blank player, choose those settings yourself. Start with a low listening volume. Press <strong>Generate</strong> to hear the result. The take repeats until you press <strong>Stop</strong>.</p>
<h2>02 · Shape the sound</h2>
<p>Change one control at a time and listen. For a busy arcade pickup, increase <strong>Energy</strong> to pack events closer together. Raise <strong>Brightness</strong> for a sharper edge. Lower <strong>Chaos</strong> for less variation. Generate another take when you’re ready.</p>
<h2>03 · Keep the take</h2>
<p>Use <strong>Save</strong> to download the WAV before generating another variation. Import it into an audio editor to trim the cue. The share button copies settings, so send the WAV itself when someone needs to hear exactly what you heard.</p>
<h2>Try a different direction</h2>
<ul>
<li><a href="../#m=underwater&amp;playback=continuous&amp;e=20&amp;b=25&amp;d=15">Underwater ambience</a> starts with sparse events and a darker tone. Press Live and slowly increase Energy. Live export creates a fresh take.</li>
<li><a href="../#m=synth&amp;playback=arp">An arpeggio</a> gives you pitch controls. Try changing the root, scale and waveform, then set the tempo.</li>
<li><a href="../#m=ui-pack&amp;playback=continuous">Interface sounds</a> gives you seven individual WAVs. Generate and choose ZIP.</li>
</ul>
"""
TECH = f"""
<h2>From a preset to a take</h2>
<p>A preset supplies the sound of each event. The sequencer decides when to play it. Try playing Bell in Continuous, then Groove. The resonances are still there, but now their attacks follow a repeating pattern of accents.</p>
<ol>
<li><strong>Source.</strong> The voices combine oscillators, noise, envelopes and filtering. A short attack can suggest a struck object. A long decay lets a bell ring out.</li>
<li><strong>Timing.</strong> Continuous spaces events freely. Arp uses eighth notes at a random or selected tempo. Groove arranges accents using five patterns. Editing scale, root or waveform in Arp selects Synth.</li>
<li><strong>Render.</strong> A Web Worker builds stereo audio away from the interface thread. The engine uses seeded randomness, stereo placement, limiting and normalization. The public share link omits the take seed.</li>
<li><strong>Playback.</strong> Web Audio plays the buffer. The visualizer reads frequency information from an AnalyserNode. Switching views does not regenerate the sound.</li>
</ol>
<h2>Live and Generate</h2>
<p><strong>Generate</strong> renders a finite take of up to 120 seconds on the public player. Long takes use more device memory. <strong>Live</strong> streams small blocks from a worker to an AudioWorklet. Changes to the sequence become audible after the queued blocks finish. Exporting during Live renders a separate take.</p>
<h2>Choosing a WAV format</h2>
<dl><dt>Standard · 44.1 kHz / 16-bit PCM</dt><dd>A practical starting point for games and small files.</dd>
<dt>High · 44.1 kHz / 24-bit PCM</dt><dd>The default for general audio editing.</dd>
<dt>Studio · 48 kHz / 24-bit PCM</dt><dd>Useful for a video timeline running at 48 kHz.</dd>
<dt>Float · 44.1 kHz / 32-bit float</dt><dd>For workflows that accept floating-point WAVs. Check your destination software first.</dd></dl>
<h2>Hosting and source</h2>
<p>The public player loads static assets from GitHub Pages. Your browser performs synthesis and export. You can also serve the docs folder locally. The Python CLI and Flask server are optional tools.</p>
<p><a href="{REPO}/tree/main/docs/engine">Read the browser engine source ↗</a> · <a href="{REPO}#web-interface">Run locally ↗</a></p>
"""
RIGHTS = f"""
<h2>Using and sharing the software</h2>
<p>The <a href="{REPO}/blob/main/LICENSE">GLORB MIT License</a> permits using, modifying and distributing the covered software, including commercially. Include the copyright and permission notices in all copies or substantial portions of the software. Read the full license for the exact terms and warranty disclaimer.</p>
<p>The <a href="{STANDARD}">Bassimat software licensing standard</a> explicitly preserves MIT for GLORB. Other Bassimat instruments may have different terms.</p>
<h2>Audio you generate</h2>
<p>The repository’s MIT License covers the software. It does not specify a separate license for generated WAVs. For a particular release, check the rights in the material you include. If you need confirmation about attribution, commercial use or distributing a sample pack, <a href="{REPO}/issues">ask the project maintainer</a> with a description of your intended use.</p>
<h2>Published recordings and other materials</h2>
<p>For a recording downloaded from the <a href="https://freesound.org/people/bassimat/packs/45732/">Freesound collection</a>, check the license on that recording’s page. Third-party dependencies and separately licensed assets retain their own terms.</p>
<p>This guide summarizes existing information and grants no additional rights.</p>
"""
FAQ = {
    'Getting started': [
        ('What is GLORB?', 'GLORB is Matteo Bassi’s free browser synthesizer. It creates procedural sound effects, musical patterns and ambient textures.'),
        ('Do I need an account or a subscription?', 'No. Open the player and press Generate. Donations are voluntary and unlock no extra features.'),
        ('Does GLORB use generative AI?', 'GLORB synthesizes audio with algorithms, oscillators and noise. It needs no text prompt or remote AI service.'),
        ('Can I use a phone?', 'Try a current mobile browser with JavaScript and Web Audio. Tap Generate to start audio. Shorter takes use less memory.'),
        ('Can I work offline?', 'The hosted player needs its files to load. For offline use, download the repository first and serve the docs directory on localhost with Python’s HTTP server.'),
    ],
    'Designing sounds': [
        ('What is the difference between a preset and a playback mode?', 'A preset chooses the sound source. A playback mode determines the timing. For example, Glass can scatter freely in Continuous or pulse with Groove.'),
        ('How do I make retro game sounds?', 'Choose Retro, use a short duration and try Groove. Generate a few variations, saving each one you like.'),
        ('How do I make rain?', 'Choose Nature, select Rain and start Continuous playback. Adjust Energy to change the activity.'),
        ('Can I create pitched melodies?', 'Choose Arp and Synth. Set the scale, root, waveform and tempo to shape a repeating musical phrase.'),
        ('Why did Arp switch my preset to Synth?', 'Changing the scale, root or waveform selects Synth. Change only the tempo to keep the current sound source.'),
        ('What do the three knobs control?', 'Energy adjusts activity, Brightness changes the tone and Chaos controls variation. Their effect depends on the sound source.'),
        ('How do I get a steady beat?', 'Choose Groove, select one of five patterns and set the tempo. Try Clockwork for crisp attacks.'),
    ],
    'Saving and sharing': [
        ('How long can a sound be?', 'The public player renders up to 120 seconds per take. Live continues until you stop it or leave the page.'),
        ('Does Live export record my performance?', 'No. It generates a new take using the current settings, duration and quality.'),
        ('Can a link reproduce the exact same sound?', 'A shared link restores player settings. The random sequence can change. Save the WAV to keep the exact generated take.'),
        ('How do I export individual UI sounds?', 'Use UI Pack in Continuous mode and select ZIP. The archive contains seven WAV files. Arp and Groove export one sequenced WAV.'),
        ('Can I use WAV files in a game engine or DAW?', 'Import the downloaded file as audio. Start with Standard for broad compatibility and check the sample formats supported by your editor or engine.'),
        ('Are downloads seamless loops?', 'Playback repeats the take. The ends may differ, so audition the join and trim or crossfade in your editor.'),
        ('Does the player export MIDI?', 'The browser player exports audio as WAV. It has no MIDI export.'),
    ],
    'Troubleshooting and privacy': [
        ('Why can’t I hear anything?', 'Turn down your volume first, tap Generate and check the tab mute setting and output device. Try a short Standard render in a current browser.'),
        ('Why is Live unavailable?', 'Live requires AudioWorklet and a secure context such as HTTPS or localhost. Try Generate if Live is unavailable.'),
        ('What if a long export fails?', 'Try a shorter duration and Standard quality. Close other memory-intensive tabs before trying again.'),
        ('Is my audio uploaded?', 'The public player generates and exports audio locally. Umami measures aggregate usage. Sentry receives error categories, app code locations, version and broad playback settings. Sentry may infer approximate location from the connection. Neither receives your audio. Settings → Report a problem sends your description to Sentry. Leave out personal details. Do Not Track and Global Privacy Control disable reporting.'),
    ],
    'Licensing': [
        ('Is GLORB open source?', 'Yes. GLORB’s original software is MIT licensed. The Bassimat licensing standard explicitly preserves this choice.'),
        ('Does the MIT License specify commercial terms for my WAVs?', 'The MIT License covers the software. It does not set separate terms for generated audio. Check any incorporated material and ask the maintainer if you need confirmation for a particular use.'),
        ('Can I redistribute recordings from Freesound?', 'Check the license on each recording’s own page for redistribution and attribution requirements.'),
    ],
}


def catalogue():
    html = (DOCS / 'index.html').read_text()
    modes = re.findall(r'<button [^>]*data-mode="([^"]+)">([^<]+)</button>', html)
    section = html.split('<h3>28 Presets</h3>')[1].split('</ul>')[0]
    descriptions = dict(re.findall(r'<li><strong>(.*?)</strong> — (.*?)</li>', section))
    cards = []
    items = []
    for i, (slug, name) in enumerate(modes, 1):
        mode = 'arp' if slug == 'synth' else 'continuous'
        link = f'#m={slug}&playback={mode}'
        items.append(dict({'@type': 'ListItem'}, position=i, name=name, url=SITE+link))
        cards.append(f'<li id="{slug}"><a href="../{escape(link)}"><small>{i:02} ↗</small>'
                     f'<strong>{name}</strong><span>{descriptions[name]}</span></a></li>')
    body = """<div id="filter" hidden>
<label for="query">Find a sound</label>
<input id="query" type="search" placeholder="Try rain, sonar or glass" autocomplete="off">
<p id="count" role="status"></p></div>
<ul class="cards">""" + '\n'.join(cards) + """</ul>
<script>
  const cards = [...document.querySelectorAll('.cards li')];
  const query = document.getElementById('query');
  const normalize = text => text.toLowerCase().replace(/[- ]/g, '');
  function filter() {
    const term = normalize(query.value.trim());
    for (const card of cards) card.hidden = !normalize(card.textContent).includes(term);
    const total = cards.filter(card => !card.hidden).length;
    document.getElementById('count').textContent = total
      ? total + ' of ' + cards.length + ' presets' : 'No matches. Try a different sound or clear your search.';
  }
  query.addEventListener('input', filter);
  document.getElementById('filter').hidden = false;
  filter();
</script>"""
    return body, {'mainEntity': {'@type': 'ItemList', 'itemListElement': items}}


def questions():
    sections, entities = [], []
    for group, pairs in FAQ.items():
        sections.append(f'<h2>{group}</h2>')
        for q, a in pairs:
            sections.append(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>')
            entities.append({'@type': 'Question', 'name': q,
                             'acceptedAnswer': {'@type': 'Answer', 'text': a}})
    return '\n'.join(sections), {'mainEntity': entities}


def recipe_html(recipe):
    settings = recipe.settings
    labels = {'scifi': 'Sci-Fi', 'ui-pack': 'UI Pack', 'four-on-floor': '4-on-floor'}
    values = [labels.get(value, str(value).capitalize()) for key, value in settings.items()
              if key not in ('energy', 'brightness', 'chaos', 'duration', 'bpm')]
    if 'bpm' in settings:
        values.append(f"{settings['bpm']} BPM")
    if 'duration' in settings:
        values.append(f"{settings['duration']} s")
    knobs = ''.join(f'<span>{key.title()} <b>{settings[key]}</b></span>'
                    for key in ('energy', 'brightness', 'chaos'))
    return f"""<article class="recipe">
<h2>{escape(recipe.name)}</h2>
<p class="patch">{escape(' · '.join(values))}</p>
<div class="knobs">{knobs}</div>
<p>{escape(recipe.tip)}</p>
<a class="cta" href="../{escape(recipe.fragment())}">Try {escape(recipe.name)} →</a>
</article>"""


def sound_page(slug, guide, peaks):
    path = f'examples/{slug}.mp3'
    bars = ''.join(f'M{i*4+2} {32-h}v{2*h}' for i, h in enumerate(peaks))
    name = escape(guide.primary.name)
    body = f"""<figure class="demo">
<figcaption><span>GLORB / AUDIO EXAMPLE</span> {name}</figcaption>
<svg viewBox="0 0 512 64" aria-hidden="true" preserveAspectRatio="none">
<path d="{bars}" stroke="currentColor" stroke-width="2"/></svg>
<audio controls preload="none" aria-label="Listen to {name}" src="../{path}"></audio>
</figure>
<p>Listen to this recorded example, then open a recipe and press Generate.
Each new take varies. Save your favourite before generating again.</p>
<div class="recipes">{recipe_html(guide.primary)}{recipe_html(guide.variation)}</div>
<h2>{escape(guide.question)}</h2>
<p>{escape(guide.answer)}</p>
<p><a href="../technical/">Compare WAV formats</a> · <a href="../licensing/">Check licensing</a></p>"""
    audio = {'@type': 'AudioObject', 'name': guide.primary.name,
             'description': guide.summary, 'encodingFormat': 'audio/mpeg',
             'contentUrl': SITE + path}
    return body, {'audio': audio}


def sitemap():
    urls = [SITE] + [SITE + slug + '/' for slug in (*PAGES, *GUIDES)]
    entries = ''.join(f'  <url><loc>{url}</loc></url>\n' for url in urls)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + entries + '</urlset>\n')


def pages():
    content = {'getting-started': (START, {}), 'presets': catalogue(),
               'technical': (TECH, {}), 'faq': questions(), 'licensing': (RIGHTS, {})}
    envelopes = json.loads((DOCS.parent / 'demo_peaks.json').read_text())
    all_pages = dict(PAGES)
    for slug, guide in GUIDES.items():
        all_pages[slug] = guide.label, guide.title, guide.summary
        content[slug] = sound_page(slug, guide, envelopes[slug])
    for slug, (label, title, description) in all_pages.items():
        body, extra = content[slug]
        url = SITE + slug + '/'
        schema = {'@context': 'https://schema.org',
                  '@type': {'faq': 'FAQPage', 'technical': 'TechArticle',
                            'presets': 'CollectionPage'}.get(slug, 'WebPage'),
                  'name': title + ' | GLORB', 'url': url, 'description': description,
                  'about': {'@id': SITE + '#application'}, **extra}
        nav = ' '.join(f'<a href="../{key}/"' + (' aria-current="page"' if key == slug else '')
                       + f'>{page[0]}</a>' for key, page in PAGES.items())
        recipes = ' '.join(f'<a href="../{key}/"' + (' aria-current="page"' if key == slug else '')
                           + f'>{guide.label}</a>' for key, guide in GUIDES.items())
        yield DOCS / slug / 'index.html', f"""<!doctype html>
<!-- Generated by build_guides.py -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | GLORB</title>
<meta name="description" content="{escape(description)}">
<link rel="canonical" href="{url}">
<link rel="icon" href="../favicon.svg">
<link rel="stylesheet" href="../guides.css">
<script type="application/ld+json">{json.dumps(schema, ensure_ascii=False, indent=2)}</script>
</head>
<body>
<header><a class="brand" href="../"><img src="../favicon.svg" width="36" height="36" alt="">GLORB</a>
<a href="../">Open player ↗</a></header>
<nav aria-label="Guides">{nav}</nav>
<main>
<h1>{title}</h1>
<p class="intro">{escape(description)}</p>
{body}
<aside><h2>Sound recipes</h2><nav aria-label="Sound recipes">{recipes}</nav></aside>
</main>
<footer><a href="../">← Back to GLORB</a><a href="{REPO}">Source on GitHub ↗</a></footer>
</body>
</html>
"""


if __name__ == '__main__':
    (DOCS / 'sitemap.xml').write_text(sitemap(), encoding='utf-8')
    for path, html in pages():
        path.parent.mkdir(exist_ok=True)
        path.write_text(html, encoding='utf-8')
