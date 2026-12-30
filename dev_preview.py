"""Serve the static GLORB player with optional dev-only error reporting."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent


def reporting_config(branch, sha):
    dsn = os.getenv("GLORB_SENTRY_DSN", "").strip()
    if (branch == "dev" and re.fullmatch(r"[a-f0-9]{7,40}", sha)
            and re.fullmatch(r"https://[a-f0-9]{32}@o[0-9]+\.ingest(?:\.[a-z0-9-]+)?\.sentry\.io/[0-9]+", dsn)):
        return {"sha": sha, "dsn": dsn}
    return {}


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "docs"), **kwargs)

    def send_head(self):
        if urlsplit(self.path).path not in ("/", "/index.html"):
            return super().send_head()
        import io
        def git(*args):
            return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()
        cfg = reporting_config(git("branch", "--show-current"), git("rev-parse", "HEAD"))
        html = (ROOT / "docs/index.html").read_bytes()
        if cfg:
            attrs = 'data-branch="dev" data-sha="{sha}" data-dsn="{dsn}"'.format(**cfg)
            html = html.replace(b'data-glorb-monitor', attrs.encode(), 1)
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(html)))
        self.end_headers()
        return io.BytesIO(html)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(os.getenv("PORT", "3000"))), Preview).serve_forever()
