"""Measure Live queue starvation, excluding startup. Run from repo root."""
import argparse
import shutil
import tempfile
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(seconds):
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        root = Path(tmp) / 'docs'
        shutil.copytree(Path(__file__).parents[1] / 'docs', root)
        # Instrument a private copy. Missing blocks differ from composed rests.
        processor = root / 'engine/live-processor.js'
        source = processor.read_text().replace('this.active = true;', '''
    this.active = true;
    this.frames = this.missing = this.gaps = this.run = this.longest = 0;
    this.port.addEventListener('message', e => {
      if (e.data.stats) this.port.postMessage({frames:this.frames, missing:this.missing,
        gaps:this.gaps, longest:this.longest, rate:sampleRate});
    });''').replace('const block = this.queue[0];', '''
      const block = this.queue[0];
      if (this.ready) {
        this.frames++;
        if (block) this.run = 0;
        else {
          this.missing++;
          if (!this.run++) this.gaps++;
          this.longest = Math.max(this.longest,this.run);
        }
      }''')
        processor.write_text(source)
        with ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=str(root))) as server:
            threading.Thread(target=server.serve_forever,daemon=True).start()
            url = f'http://127.0.0.1:{server.server_port}/'
            browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
            page.goto(url+'#m=clockwork&e=100&b=45&c=100&bg=particles')
            page.click('#btn-live')
            page.wait_for_function('isPlaying && live')
            page.evaluate('''() => {
              live.node.port.onmessage = e => window.report=e.data;
              window.startTime = audioCtx.currentTime;
              window.probe = () => live.node.port.postMessage({stats:true,...renderSettings()});
            }''')
            start = time.monotonic()
            for index, actions in enumerate([[], ['[data-mode=synth]', '[data-playback=arp]'],
                                            ['[data-playback=groove]', '[data-groove-tmpl=breakbeat]'],
                                            ['[data-mode=nature]', '[data-playback=continuous]']]):
                for selector in actions:
                    page.click(selector)
                if index == 2:
                    with page.expect_download():
                        page.click('#btn-generate')
                # Headless browsers can run slower than wall time on a busy host.
                # Require the full playback duration, with a timeout for a stalled clock.
                page.wait_for_function('t => audioCtx.currentTime - startTime >= t',
                                       arg=seconds*(index+1)/4, polling=500,
                                       timeout=seconds*500+10000)
                page.evaluate('window.report=null; probe()')
                page.wait_for_function('window.report && window.report.frames', timeout=5000)
                result = page.evaluate('window.report')
                print(index, round(time.monotonic()-start,2), result, flush=True)
            page.click('#btn-live')
            browser.close()
            server.shutdown()
            assert not errors, errors
            assert result['frames']/result['rate'] >= seconds, 'clock stalled'
            assert result['missing'] == 0, 'queue underrun'


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--seconds',type=int,default=300)
    check(parser.parse_args().seconds)
