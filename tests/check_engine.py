"""Offline Chromium integration test. Run python tests/check_engine.py."""
import shutil
import io
import zipfile
import threading
import wave
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


def check():
    root = Path(__file__).parents[1] / "docs"
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page()
        page.set_default_timeout(10000)
        requests = []

        def intercept(route):
            if route.request.url.startswith("http://127.0.0.1:"):
                return route.continue_()
            if "railway.app" in route.request.url:
                requests.append(route.request.url)
            route.abort()

        page.route("**/*", intercept)
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        page.locator("#knob-energy").fill("85")
        page.wait_for_selector("#status:text('preview ·')")
        page.click("#btn-generate")
        with page.expect_download() as download:
            page.click("#btn-download")
        with wave.open(str(download.value.path())) as wav:
            assert (wav.getframerate(), wav.getsampwidth(), wav.getnchannels()) == (44100, 3, 2)
            assert wav.getnframes() == 5 * 44100
        assert not requests, requests
        page.evaluate("""async () => {
          const ctx = new AudioContext({sampleRate: 44100});
          const body = {preset:'glorb', duration:2, seed:42, quality:'high'};
          const local = options => glorbEngine.request({...body, ...options}, null, ctx,
            () => { throw Error('unexpected fallback'); });
          for (const [quality, rate, bits] of [
            ['standard',44100,16], ['high',44100,24], ['studio',48000,24], ['float',44100,32]
          ]) {
            const {buffer, blob} = await local({quality});
            const view = new DataView(await blob.arrayBuffer());
            if (view.getUint32(24,true) !== rate || view.getUint16(34,true) !== bits ||
                buffer.numberOfChannels !== 2 || Math.abs(buffer.duration - 2) > .001)
              throw Error('format: ' + quality);
            const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
            if (!left.every(Number.isFinite) || !right.every(Number.isFinite) ||
                !left.some((x,i) => Math.abs(x-right[i]) > .1) ||
                !left.some(x => Math.abs(x) > .5)) throw Error('invalid stereo output');
          }
          const take = async seed => new Uint8Array(await (await local({seed})).blob.arrayBuffer());
          const first = await take(42), again = await take(42), other = await take(43);
          if (!first.every((x,i) => x === again[i]) || first.every((x,i) => x === other[i]))
            throw Error('seed mismatch');
          const fallback = () => 'server';
          for (const preset of ['retro','haptic','ui-pack','bell','bass','pinball','modem',
                                'scifi','radio','glitch','foley','clockwork','glass','gamelan',
                                'creature','cat','birds','insects','electricity','horror',
                                'nature','weather','underwater','granular','lofi','cave','synth']) {
            for (const quality of ['standard','high','studio','float']) {
              const {buffer,zip} = await local({preset,quality});
              const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
              if (!left.every(Number.isFinite) || !right.every(Number.isFinite) ||
                  !left.some((x,i) => Math.abs(x-right[i]) > .05) ||
                  !left.some(x => Math.abs(x) > .3) ||
                  (preset === 'ui-pack' ? !zip : Math.abs(buffer.duration-2) > .001))
                throw Error('bad render ' + preset + quality);
            }
            const preview = await local({preset,preview:true});
            if (preview.blob || preview.zip || Math.abs(preview.buffer.duration-2) > .001)
              throw Error('bad preview ' + preset);
          }
          const presets = [...document.querySelectorAll('[data-mode]')].map(p => p.dataset.mode);
          if (new Set(presets).size !== 28) throw Error('missing presets ' + presets);
          for (const preset of presets) {
            for (const playback of ['arp','groove']) {
              const {buffer,zip} = await local({preset,playback,duration:1,bpm:120});
              if (zip || buffer.length !== 44100 || buffer.numberOfChannels !== 2 ||
                  ![0,1].every(c => buffer.getChannelData(c).every(Number.isFinite) &&
                    buffer.getChannelData(c).some(x => Math.abs(x) > .1)))
                throw Error('bad sequence ' + preset + playback);
            }
          }
          for (const change of [{preset:'unknown'}, {playback:'unknown'}])
            if (await glorbEngine.request({...body,...change}, null, ctx, fallback) !== 'server')
              throw Error('wrong engine');
          const controller = new AbortController();
          const pending = glorbEngine.request(body, controller.signal, ctx, fallback);
          controller.abort();
          if (await pending.catch(error => error.name) !== 'AbortError') throw Error('cancel');
          await ctx.close();
        }""")
        page.click("[data-mode=ui-pack]")
        page.click("#btn-generate")
        with page.expect_download() as download:
            page.click("#btn-download")
        with zipfile.ZipFile(download.value.path()) as archive:
            assert archive.testzip() is None
            assert set(archive.namelist()) == {name + ".wav" for name in
                ("hover", "click", "confirm", "error", "success", "notification", "whoosh")}
            for name in archive.namelist():
                with wave.open(io.BytesIO(archive.read(name))) as clip:
                    assert (clip.getframerate(), clip.getsampwidth(), clip.getnchannels()) == (44100,3,2)
                    assert clip.getnframes() > 0
        assert not requests, requests
        page.click("[data-playback=groove]")
        page.click("#btn-generate")
        with page.expect_download() as download:
            page.click("#btn-download")
        with wave.open(str(download.value.path())) as wav:
            assert wav.getnframes() == 5 * 44100
        page.click("[data-mode=synth]")
        page.click("[data-playback=arp]")
        page.click("[data-arp-scale=dorian]")
        page.reload()
        assert page.evaluate("renderSettings().arp_scale") == 'dorian'
        assert not requests, requests
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    check()
