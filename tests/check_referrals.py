"""Check Pages referral events in Chromium without sending analytics."""
import json
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'docs'
site = 'https://bassimatte.github.io/glorb/'
stub = """
window.umami = {track(name, data) {
  const payload = glorbBeforeSend('event', {name, data, referrer: document.referrer});
  fetch('/collect', {method:'POST', body:JSON.stringify({payload})});
}};
"""
tracker = Path(sys.argv[1]).read_text() if len(sys.argv) > 1 else stub


def check(host, expected=None, flag=None, base=site):
    page = browser.new_page()
    requests, loads, errors = [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if flag:
        page.add_init_script(f"Object.defineProperty(navigator,'{flag}',{{value:'1'}})")

    def intercept(route):
        req = route.request
        if req.is_navigation_request():
            return route.fulfill(path=root / 'index.html')
        if req.url == 'https://cloud.umami.is/script.js':
            loads.append(req.url)
            return route.fulfill(body=tracker, content_type='application/javascript')
        if '/engine/' in req.url:
            return route.fulfill(path=root / 'engine' / req.url.split('/')[-1])
        if req.method == 'POST':
            requests.append(req.post_data)
        return route.fulfill(json={}, headers={'Access-Control-Allow-Origin': '*'})

    page.route('**/*', intercept)
    page.goto(base + '?private-query#private-hash', referer=f'https://{host}/private-path?secret')
    page.wait_for_load_state('networkidle')
    assert not errors, errors
    assert len(loads) == int(base == site and not flag), (host, flag, loads)
    assert all('private-' not in body and 'secret' not in body for body in requests), requests
    payloads = [json.loads(body)['payload'] for body in requests]
    events = [p['data'] for p in payloads if p.get('name') == 'glorb_ai_referral']
    assert events == ([{'source': expected}] if expected else []), (host, events)
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for host, source in [('chatgpt.com', 'chatgpt'), ('chat.openai.com', 'chatgpt'),
                         ('claude.ai', 'claude'), ('www.perplexity.ai', 'perplexity'),
                         ('perplexity.ai', 'perplexity'), ('gemini.google.com', 'gemini'),
                         ('copilot.microsoft.com', 'copilot')]:
        check(host, source)
    check('chatgpt.com.example.org')
    check('chatgpt.com', flag='doNotTrack')
    check('chatgpt.com', flag='globalPrivacyControl')
    check('chatgpt.com', base='https://preview.example.org/glorb/')
    browser.close()
    print('Referral checks passed')
