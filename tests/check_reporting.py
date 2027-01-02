"""Run with the real pinned Sentry bundle as argv[1]. No events leave the test."""
import json
import shutil
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright


def check():
    docs = Path(__file__).resolve().parents[1] / 'docs'
    sdk = Path(sys.argv[1]).read_bytes()
    dsn = 'https://' + 'a'*32 + '@o1.ingest.sentry.io/123'
    handler = partial(SimpleHTTPRequestHandler, directory=str(docs))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        local = f'http://127.0.0.1:{server.server_port}/'
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        for mode in ('off','main','dnt','gpc','blocked','enabled','production','prod-dnt','prod-gpc','other','copy'):
            root = {'other':'https://bassimatte.github.io/other/',
                    'copy':'https://example.org/glorb/'}.get(mode,
                    'https://bassimatte.github.io/glorb/' if mode.startswith('prod') else local)
            enabled = mode in ('enabled','production')
            page = browser.new_page()
            page.set_default_timeout(7000)
            events, loads = [], []
            if mode.endswith(('dnt','gpc')):
                prop = 'doNotTrack' if mode.endswith('dnt') else 'globalPrivacyControl'
                page.add_init_script("Object.defineProperty(navigator, '"+prop+"', {value:'1'})")
            html = (docs/'index.html').read_text()
            if root == local and mode != 'off':
                branch = 'main' if mode == 'main' else 'dev'
                html = html.replace('data-glorb-monitor',
                                    f'data-branch="{branch}" data-sha="abcdef123" data-dsn="{dsn}"')
            cors = {'Access-Control-Allow-Origin':'*'}

            def route(r):
                req = r.request
                url = req.url.split('?')[0]
                if url == root:
                    return r.fulfill(body=html,content_type='text/html')
                if url.startswith(root+'engine/'):
                    return r.fulfill(path=docs/'engine'/url.split('/')[-1],content_type='application/javascript')
                if url.startswith('https://browser.sentry-cdn.com/'):
                    loads.append(url)
                    if mode == 'blocked':
                        return r.abort()
                    return r.fulfill(body=sdk,headers=cors,content_type='application/javascript')
                if url == root+'version.json' or url.startswith('https://api.github.com/'):
                    return r.fulfill(json={'sha':'abcdef123'},headers=cors)
                if '.ingest.' in url:
                    if mode == 'production':
                        assert '/api/4512633157517392/envelope/' in url
                    assert 'referer' not in req.headers
                    if req.method == 'POST':
                        events.append(req.post_data)
                    return r.fulfill(status=503 if len(events)==4 else 200,headers=cors,body='{}')
                return r.abort()

            page.route('**/*',route)
            page.goto(root+'?privateToken=secret-name#m=clockwork')
            if enabled:
                page.wait_for_selector('#btn-problem',state='attached')
            page.evaluate("""() => {
              window.glorbMonitor?.report('export', new DOMException('secret-name','AbortError'));
              window.glorbMonitor?.report('export', new Error('secret-name'));
              setTimeout(() => { throw new TypeError('secret-name'); }, 0);
              Promise.reject(new Error('secret-name'));
            }""")
            page.wait_for_timeout(300)
            assert len(loads) == int(enabled or mode == 'blocked'), mode
            if not enabled:
                assert not events and not page.locator('#btn-problem').count()
                page.close()
                continue
            page.evaluate('Sentry.flush(3000)')
            assert len(events)==3, len(events)
            auto = [json.loads(e.split('\n')[2]) for e in events]
            assert {e['tags']['workflow'] for e in auto} == {'uncaught','rejection','export'}
            for e in auto:
                assert e['release']=='glorb@abcdef123' and e['environment']==('production' if mode=='production' else 'dev')
                assert not {'user','request','breadcrumbs'} & e.keys()
                assert 'stacktrace' not in e['exception']['values'][0] or e['exception']['values'][0]['stacktrace']['frames']
            page.click('#float-gear')
            page.click('#btn-problem')
            field = page.locator('#problem-dialog textarea')
            submit = page.locator('#problem-dialog [type=submit]')
            field.fill('    ')
            submit.click()
            assert len(events)==3
            field.fill('Test problem')
            submit.click()
            page.wait_for_selector("#problem-dialog :text('Delivery unconfirmed')")
            assert field.input_value()=='Test problem'
            submit.click()
            page.wait_for_selector("#problem-dialog :text('Report sent')")
            assert field.input_value()==''
            assert len(events)==5
            assert json.loads(events[4].split('\n')[2])['contexts']['feedback']['message']=='Test problem'
            assert page.inner_text('#app-version-link') == 'abcdef1'
            page.click('#problem-dialog [type=button]')
            if mode == 'production':
                # Chromium fetches AudioWorklet modules outside Playwright routing.
                # Exercise the deployed path filter without relying on a live server.
                page.evaluate("glorbMonitor.report('worker', null)")
                page.evaluate('Sentry.flush(3000)')
                frames = json.loads(events[-1].split('\n')[2])['exception']['values'][0]['stacktrace']['frames']
                assert any(f['filename']=='/glorb/engine/monitor.js' for f in frames)
                assert not any(token in event for event in events
                               for token in ('privateToken','secret-name','clockwork','breadcrumbs'))
                page.close()
                continue
            page.click('#btn-live')
            page.wait_for_function('live && isPlaying')
            page.evaluate("() => { glorbEngine.exportFile = async () => { throw Error('secret-name') } }")
            page.click('#btn-generate')
            page.wait_for_selector("#status:text('export failed')")
            page.click('#btn-live')
            page.evaluate("() => { window.Worker = class { constructor() { throw Error('secret-name') } } }")
            page.click('#btn-live')
            page.wait_for_selector("#status:text('live audio unavailable')")
            page.click('#btn-generate')
            page.wait_for_selector("#status:text('Local audio unavailable')")
            page.evaluate('Sentry.flush(3000)')
            failures = [json.loads(e.split('\n')[2]) for e in events[5:]]
            assert {e['tags']['workflow'] for e in failures} == {'playback','export','generate'}
            assert any(f.get('lineno') and f['filename']=='/engine/live.js' for e in failures
                       for f in e['exception']['values'][0]['stacktrace']['frames'])
            page.evaluate("""() => {for (let i=0;i<15;i++) glorbMonitor.report('preview',new Error('secret-name'));}""")
            page.evaluate('Sentry.flush(3000)')
            assert len(events)==14, len(events)
            for e in events:
                assert not any(v in e for v in ['privateToken','secret-name','clockwork','breadcrumbs']), 'unexpected data'
            page.close()
        browser.close()
        server.shutdown()


if __name__ == '__main__':
    check()
