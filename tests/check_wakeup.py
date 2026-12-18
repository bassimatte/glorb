"""Run with python tests/check_wakeup.py using Playwright and system Chromium.

Serve the Pages HTML in memory and intercept every request, including analytics.
"""
import asyncio
import io
from pathlib import Path
import shutil
import wave

from playwright.async_api import async_playwright


async def check():
    html = (Path(__file__).parents[1] / "docs/index.html").read_text()
    # The static build ships without an API. Exercise the opt-in configuration.
    assert "const GLORB_API_BASE = '';" in html
    html = html.replace("const GLORB_API_BASE = '';",
                        "const GLORB_API_BASE = 'https://glorb-production.up.railway.app';")
    wav = io.BytesIO()
    with wave.open(wav, "wb") as audio:
        audio.setparams((2, 2, 22050, 0, "NONE", ""))
        audio.writeframes(bytes(176400))

    calls = []
    release = asyncio.Event()
    ping_started = asyncio.Event()
    ping_status = 200
    render_status = 200

    async def route_request(route):
        url = route.request.url
        if url == "https://glorb.test/":
            return await route.fulfill(content_type="text/html", body=html)
        if not url.startswith("https://glorb-production.up.railway.app/"):
            return await route.abort()
        headers = {"Access-Control-Allow-Origin": "*"}
        if url.endswith("/ping"):
            calls.append("ping")
            ping_started.set()
            await release.wait()
            return await route.fulfill(status=ping_status, headers=headers, body="ok")
        calls.append("preview" if route.request.post_data_json.get("preview") else "full")
        await route.fulfill(status=render_status, headers=headers,
                            content_type="audio/wav", body=wav.getvalue())

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = await browser.new_page()
        page.set_default_timeout(8000)
        await page.route("**/*", route_request)
        await page.goto("https://glorb.test/")
        await page.locator("#slider-dur").fill("10")
        assert calls == [], calls

        # Generate supersedes a pending preview during the same cold start.
        await page.click("[data-mode=nature]")
        await asyncio.wait_for(ping_started.wait(), 3)
        await page.click("#btn-generate")
        await page.wait_for_selector("#wakeup-overlay.visible")
        release.set()
        await page.wait_for_selector("#btn-download")
        assert calls == ["ping", "full"], calls
        assert not await page.locator("#wakeup-overlay.visible").count()

        # A failed warm POST is never replayed, and invalidates readiness.
        render_status = 502
        await page.click("#btn-generate")
        await page.wait_for_selector("#status:text('server error 502')")
        assert calls == ["ping", "full", "full"], calls
        ping_status = 503
        await page.click("#btn-generate")
        await page.wait_for_selector("#status:text('Audio server unavailable')")
        assert calls[3:] == ["ping"] * 3, calls
        assert not await page.locator("#wakeup-overlay.visible").count()

        # An explicit retry works after the backend recovers.
        ping_status = render_status = 200
        await page.click("#btn-generate")
        await page.wait_for_selector("#btn-download")
        assert calls[6:] == ["ping", "full"], calls
        await browser.close()


if __name__ == "__main__":
    asyncio.run(check())
