"""Test the static guides on a project subpath with no external requests."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import threading
from urllib.parse import parse_qs, urlsplit
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass  # Rapid preset navigation can cancel an outstanding asset load.

    def log_message(self, *args):
        pass


root = Path(__file__).resolve().parents[1]
temp = TemporaryDirectory()
(Path(temp.name) / 'docs').symlink_to(root / 'docs', target_is_directory=True)
handler = partial(QuietHandler, directory=temp.name)
with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/docs/'
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page()
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    for width in (360, 1280):
        page.set_viewport_size({'width': width, 'height': 820})
        for slug in ('technical', 'licensing', 'getting-started', 'faq', 'presets'):
            assert page.goto(base + slug + '/').ok
            # The portfolio header marks the FAQ URL on its language link.
            current = page.locator('.language-switcher [aria-current]' if slug == 'faq' else 'nav [aria-current]')
            assert current.count() == 1
            assert current.evaluate('a => a.href') == page.url
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width, slug)
            if slug == 'faq':
                page.locator('main summary').first.click()
                assert page.locator('main details[open] p').is_visible()
        page.fill('#query', 'SONAR')
        assert page.locator('.cards li:visible strong').all_text_contents() == ['Underwater']
        page.fill('#query', 'no-match')
        assert 'No matches' in page.inner_text('#count')
        page.fill('#query', '')
        assert page.locator('.cards li:visible').count() == 28
    links = page.locator('.cards a').evaluate_all('nodes => nodes.map(a => [a.parentNode.id,a.href])')
    for slug, url in links:
        page.goto(url)
        assert page.locator('.mode-pill.active').get_attribute('data-mode') == slug, slug
        expected = 'arp' if slug == 'synth' else 'continuous'
        assert page.locator('[data-playback].active').get_attribute('data-playback') == expected
        page.goto(base + 'presets/')
    page.goto(base + 'getting-started/')
    page.click('.cta')
    # Wait for the player to restore the preset from the link before checking it.
    page.wait_for_load_state('load')
    assert page.locator('.mode-pill.active').get_attribute('data-mode') == 'retro'
    assert page.locator('[data-playback].active').get_attribute('data-playback') == 'groove'
    assert page.input_value('#slider-dur') == '3'
    page.click('#btn-generate')
    page.wait_for_selector('#btn-play.playing', timeout=10000)
    with page.expect_download() as download:
        page.click('#btn-download')
    assert download.value.path().read_bytes()[:4] == b'RIFF'
    page.goto(base)
    guides = page.locator('.about-glorb-links a[href$="-sound-generator/"]').evaluate_all(
        'links => links.map(link => link.href)')
    assert len(guides) == 5
    for guide in guides:
        for width in (320, 1280):
            page.set_viewport_size({'width': width, 'height': 820})
            assert page.goto(guide).ok
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), guide
            assert page.locator('audio').evaluate("a => a.paused && a.preload === 'none'")
        page.locator('audio').evaluate('a => a.play()')
        page.wait_for_function("document.querySelector('audio').currentTime > 0", timeout=5000)
        links = page.locator('.recipe a').evaluate_all('links => links.map(link => link.href)')
        assert len(links) == 2
        for url in links:
            page.goto(url)
            settings = parse_qs(urlsplit(url).fragment)
            actual = parse_qs(urlsplit(page.url).fragment)
            for key, value in settings.items():
                assert actual.get(key) == value, (key, settings, actual)
            assert page.locator('.mode-pill.active').get_attribute('data-mode') == settings['m'][0]
            assert page.locator('[data-playback].active').get_attribute('data-playback') == settings['playback'][0]
            page.click('#btn-generate')
            page.wait_for_selector('#btn-play.playing', timeout=15000)
            if settings['m'] == ['ui-pack'] and settings['playback'] == ['continuous']:
                with page.expect_download() as pack:
                    page.click('#btn-download')
                from zipfile import ZipFile
                with ZipFile(pack.value.path()) as archive:
                    assert len(archive.namelist()) == 7
                    assert archive.testzip() is None
            page.goto(guide)
    assert not errors, errors
    browser.close()
    server.shutdown()
    temp.cleanup()
    print('Guide checks passed')
