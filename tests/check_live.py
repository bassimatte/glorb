"""Run python tests/check_live.py or supply a local Flask URL as argv[1]."""
import os
import shutil
import sys
import threading
import wave
import zipfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


def check(url):
    with sync_playwright() as pw:
        webkit = os.getenv('GLORB_BROWSER') == 'webkit'
        if webkit:
            browser = pw.webkit.launch(executable_path=pw.webkit.executable_path)
            page = browser.new_page(**pw.devices['iPhone 13'])
        else:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            page = browser.new_page(**pw.devices['Pixel 5'])
        print(browser.browser_type.name, browser.version, flush=True)
        page.set_default_timeout(25000)
        errors, requests = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))

        def intercept(route):
            target = route.request.url
            if 'railway.app' in target or '/generate' in target or '/ping' in target or '/ui-pack-zip' in target:
                requests.append(target)
            if target.startswith(url):
                return route.continue_()
            route.abort()

        page.route("**/*", intercept)
        page.goto(url)
        page.tap("[data-playback=arp]")
        assert page.evaluate("renderSettings().preset") == "glorb"
        for selector in ("#arp-scales", "#arp-roots", "#arp-waves"):
            assert page.is_visible(selector)
        for option in ("scale=major", "root=D", "wave=tri"):
            page.tap("[data-mode=clockwork]")
            page.tap(f"[data-arp-{option}]")
            assert page.is_visible("[data-mode=synth].active")
        page.reload()
        settings = page.evaluate("renderSettings()")
        assert settings["preset"] == "synth" and settings["playback"] == "arp"
        assert (settings["arp_scale"], settings["arp_root"], settings["arp_wave"]) == ("major", "D", "tri")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.tap("#btn-live")
        page.wait_for_function("isPlaying || !live")
        assert page.evaluate("!!live"), (page.inner_text("#status"), errors)
        audio = """() => {
          const samples = new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(samples);
          return samples.every(Number.isFinite) && samples.some(v => Math.abs(v) > .01);
        }"""
        page.wait_for_function(audio)
        page.evaluate("window.original = live.node")
        page.fill("#knob-energy", "80")
        page.fill("#knob-bright", "90")
        page.fill("#knob-chaos", "30")
        page.click("#btn-viz")
        page.tap("#viz-close")
        page.click("[data-playback=groove]")
        page.click("[data-groove-tmpl=breakbeat]")
        page.click("[data-mode=nature]")
        page.click("[data-variant=rain]")
        page.click("[data-playback=continuous]")
        page.wait_for_timeout(1200)
        page.wait_for_function(audio)
        assert page.evaluate("live.node === original && !audioBuffer && !vizActive")
        with page.expect_download() as download:
            page.click("#btn-generate")
        with wave.open(str(download.value.path())) as wav:
            assert wav.getnframes() == 5 * 44100
            assert wav.getsampwidth() == 3
        assert page.evaluate("live.node === original && isPlaying")
        page.wait_for_function(audio)
        page.click("#btn-live")
        assert page.evaluate("!isPlaying && !live")
        page.click("#btn-live")
        page.wait_for_function("isPlaying")
        page.wait_for_function(audio)
        page.click("#btn-live")
        page.click("[data-mode=ui-pack]")
        page.click("#btn-live")
        page.wait_for_function("isPlaying && !!live")
        with page.expect_download() as download:
            page.click("#btn-generate")
        with zipfile.ZipFile(download.value.path()) as archive:
            assert len(archive.namelist()) == 7 and archive.testzip() is None
        page.click("#btn-live")
        page.reload()
        page.evaluate("""() => {
            unlockAudio();
            Object.defineProperty(Object.getPrototypeOf(audioCtx.audioWorklet), 'addModule', {
              value: async () => { throw Error('blocked'); }
            });
        }""")
        page.click("#btn-live")
        page.wait_for_selector("#status:text('live audio unavailable')")
        assert page.inner_text("#btn-generate").lower() == "generate"
        if not sys.argv[1:]:
            # Force failure with and without the router. No automatic server wakeup.
            page.evaluate("window.Worker = undefined")
            for script in ["void 0", "window.glorbEngine = undefined"]:
                page.evaluate(script)
                page.click("#btn-generate")
                page.wait_for_selector("#status:text('Local audio unavailable')")
            assert page.evaluate("audioFetch('/ui-pack-zip').catch(e => e.message.includes('Local audio'))")
        assert not errors and not requests, (errors, requests)
        browser.close()


if __name__ == "__main__":
    root = Path(__file__).parents[1] / "docs"
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        check(sys.argv[1] if len(sys.argv)>1 else f"http://127.0.0.1:{server.server_port}/")
        server.shutdown()
