"""
server.py — Flask web server for Glorb.
Serves the UI and exposes /generate (WAV or ZIP) and /nature-variants endpoints.
"""

import ctypes
import gc
import json
import time
import io
import zipfile
import sys
import os

import numpy as np
import soundfile as sf
from flask import Flask, render_template, request, send_file, send_from_directory
from flask_cors import CORS

sys.path.insert(0, os.path.dirname(__file__))
import main as bb
from dev_preview import reporting_config

app = Flask(__name__)
CORS(app)  # allow GitHub Pages to call the hosted backend

import threading
_render_sem = threading.Semaphore(1)  # one render at a time; prevents RAM spikes from concurrent requests
_MAX_WAIT   = 120                     # seconds to wait for a slot before returning 503


_DITHER_BITS = {"PCM_16": 16, "PCM_24": 24, "PCM_32": 32}
_METRICS = os.getenv("GLORB_METRICS", "false").lower() == "true"
_TRIM_MIN = float(os.getenv("GLORB_TRIM_MIN_DURATION", "10"))
_trim = None
if sys.platform.startswith("linux") and os.getenv("GLORB_MEMORY_TRIM", "true").lower() == "true":
    try:
        _trim = ctypes.CDLL(None).malloc_trim
        _trim.argtypes = [ctypes.c_size_t]
    except (AttributeError, OSError):
        pass  # e.g. musl


def _rss_kib():
    try:
        with open("/proc/self/status") as status:
            for line in status:
                if line.startswith("VmRSS:"):
                    return int(line.split()[1])
    except (OSError, ValueError, IndexError):
        return None


def _render_start():
    return (time.perf_counter(), _rss_kib()) if _METRICS else None


def _track_response(response, start, duration, quality, preset, playback, kind):
    """Keep only scalar metadata alive while the file is in transit."""
    trim = _trim if duration >= _TRIM_MIN else None
    if not trim and start is None:
        return response
    if start is not None:
        elapsed = round((time.perf_counter() - start[0]) * 1000)
        size = response.content_length
        if preset not in bb.SOUND_PRESETS and preset not in ("arp", "groove"):
            preset = "other"
        if playback not in bb.PLAYBACK_MODES:
            playback = "other"

    def cleanup():
        if trim:
            gc.collect()
            trim(0)
        if start is not None:
            print("[GLORB]", json.dumps(dict(
                kind=kind, preset=preset, playback=playback, duration=duration,
                quality=quality, render_ms=elapsed, response_bytes=size,
                rss_before_kib=start[1], rss_after_kib=_rss_kib(),
            )), flush=True)

    # send_file uses direct passthrough, bypassing Response.close on WSGI.
    # Keep streaming but run cleanup after the underlying BytesIO closes.
    response.direct_passthrough = False
    response.call_on_close(cleanup)
    return response

def _apply_tpdf_dither(audio, subtype):
    """TPDF dither in-place: triangular noise of amplitude 1 LSB before quantisation.
    No-op for floating-point subtypes.
    """
    bits = _DITHER_BITS.get(subtype)
    if bits is None:
        return audio
    lsb = 2.0 / (2 ** bits)
    for block in bb.audio_blocks(audio):
        noise = np.random.uniform(-0.5, 0.5, block.shape).astype(np.float32)
        noise += np.random.uniform(-0.5, 0.5, block.shape).astype(np.float32)
        noise *= lsb
        block += noise
    return audio


def _normalize(audio):
    """Peak-normalize to -0.1 dBFS in-place (0.9886 linear)."""
    peak = bb.audio_peak(audio)
    if peak > 0:
        np.multiply(audio, 0.9886 / peak, out=audio)
    return audio


def _wav_bytes(audio, sample_rate, subtype):
    _normalize(audio)
    _apply_tpdf_dither(audio, subtype)
    buf = io.BytesIO()
    sf.write(buf, audio, sample_rate, subtype=subtype, format="WAV")
    buf.seek(0)
    return buf


@app.route("/engine/<filename>")
def browser_engine(filename):
    return send_from_directory("docs/engine", filename)


@app.route("/ping")
def ping():
    return "ok", 200


@app.route("/")
def index():
    cfg = reporting_config(os.getenv("RAILWAY_GIT_BRANCH") or os.getenv("GITHUB_BRANCH", ""),
                           os.getenv("RAILWAY_GIT_COMMIT_SHA") or os.getenv("GITHUB_SHA", ""))
    return render_template("index.html", max_duration=int(_MAX_DURATION), reporting=cfg)


# Server-side duration cap for hosted deployments.
_MAX_DURATION = float(os.environ.get("GLORB_MAX_DURATION", 120 if os.getenv("RAILWAY_PROJECT_ID") else 300))


@app.route("/generate", methods=["POST"])
def generate():
    # The synthesis engine uses process-wide knobs and sample rate. Lock
    # before changing them, including when a client cancels a preview.
    if not _render_sem.acquire(timeout=_MAX_WAIT):
        return {"error": "server busy — please wait a moment and try again"}, 503
    try:
        return _generate()
    finally:
        _render_sem.release()


def _generate():
    data     = request.get_json(silent=True) or {}
    preview = data.get("preview") is True
    duration = 2 if preview else float(data.get("duration", 10.0))
    quality = "standard" if preview else data.get("quality", "high")
    # New architecture: playback (continuous/arp/groove) + preset (sound source)
    # Legacy fallback: if only 'mode' is sent treat it as playback=continuous, preset=mode
    playback = data.get("playback", "continuous")
    preset   = data.get("preset",   data.get("mode", "glorb"))
    variant  = data.get("variant",  None)   # for nature preset

    # Knob params (0–100, default 50)
    bb.KNOB_ENERGY     = max(0, min(100, int(data.get("energy",     50))))
    bb.KNOB_BRIGHTNESS = max(0, min(100, int(data.get("brightness", 50))))
    bb.KNOB_CHAOS      = max(0, min(100, int(data.get("chaos",      50))))

    # Playback-specific params
    bpm             = data.get("bpm",            None)
    groove_template = data.get("groove_template", "four-on-floor")
    arp_scale       = data.get("arp_scale",       None)
    arp_root        = data.get("arp_root",        None)
    arp_wave        = data.get("arp_wave",        None)

    duration = max(1.0, min(duration, _MAX_DURATION))
    if quality not in bb.QUALITY_PRESETS:
        quality = "high"

    sample_rate, subtype, _ = bb.QUALITY_PRESETS[quality]
    bb.SAMPLE_RATE = sample_rate

    def _finish(audio, name):
        output_rate = sample_rate
        if preview:
            # Preserve filter cutoffs at synthesis time, then anti-alias and
            # decimate. The UI pack normally ignores the requested duration.
            from scipy.signal import resample_poly
            audio = resample_poly(audio[:int(duration * sample_rate)], 1, 2, axis=0)
            output_rate //= 2
        seconds = len(audio) / output_rate
        buf = _wav_bytes(audio, output_rate, subtype)
        response = send_file(buf, mimetype="audio/wav", as_attachment=False, download_name=name)
        kind = "preview" if preview else "generation"
        return _track_response(response, start, seconds, quality, preset, playback, kind)

    start = _render_start()
    # ── Groove playback ───────────────────────────────────────────
    if playback == "groove":
        audio = bb.make_groove_sequence(
            duration,
            bpm=int(bpm or 90),
            template=groove_template,
            preset=preset,
        )
        return _finish(audio, f"glorb_groove_{preset}.wav")

    # ── Arp playback ──────────────────────────────────────────────
    if playback == "arp":
        audio = bb.make_arp_sequence(
            duration,
            bpm=bpm,
            scale=arp_scale,
            root=arp_root,
            wave=arp_wave,
            preset=preset,
        )
        return _finish(audio, f"glorb_arp_{preset}.wav")

    # ── Continuous playback (original behaviour) ──────────────────
    # UI Pack special case
    if preset == "ui-pack":
        sounds = bb.make_ui_pack()
        silence_gap = bb.silence(0.25)
        parts = []
        for audio in sounds.values():
            peak = np.max(np.abs(audio))
            if peak > 0:
                np.multiply(audio, 0.9886 / peak, out=audio)
            parts.append(audio)
            parts.append(silence_gap)
        combined = np.concatenate(parts[:-1])
        del parts, sounds, silence_gap
        return _finish(combined, "glorb_ui_pack_preview.wav")

    _CONTINUOUS_FN = {
        "nature":    lambda: bb.make_nature_sequence(duration, variant)[0],
        "scifi":     lambda: bb.make_scifi_sequence(duration),
        "haptic":    lambda: bb.make_haptic_sequence(duration),
        "radio":     lambda: bb.make_radio_sequence(duration),
        "retro":     lambda: bb.make_retro_sequence(duration),
        "foley":     lambda: bb.make_foley_sequence(duration),
        "underwater":lambda: bb.make_underwater_sequence(duration),
        "weather":   lambda: bb.make_weather_sequence(duration),
        "bell":      lambda: bb.make_bell_sequence(duration),
        "bass":      lambda: bb.make_bass_sequence(duration),
        "glitch":    lambda: bb.make_glitch_sequence(duration),
        "pinball":   lambda: bb.make_pinball_sequence(duration),
        "horror":    lambda: bb.make_horror_sequence(duration),
        "granular":  lambda: bb.make_granular_sequence(duration),
        "lofi":      lambda: bb.make_lofi_sequence(duration),
        "modem":     lambda: bb.make_modem_sequence(duration),
        "insects":   lambda: bb.make_insects_sequence(duration),
        "gamelan":   lambda: bb.make_gamelan_sequence(duration),
        "glass":     lambda: bb.make_glass_sequence(duration),
        "clockwork": lambda: bb.make_clockwork_sequence(duration),
        "creature":  lambda: bb.make_creature_sequence(duration),
        "cat":       lambda: bb.make_cat_sequence(duration),
        "birds":     lambda: bb.make_birds_sequence(duration),
        "electricity":lambda: bb.make_electricity_sequence(duration),
        "cave":      lambda: bb.make_cave_sequence(duration),
        # legacy: if someone sends mode=arp or mode=groove, honour it
        "arp":       lambda: bb.make_arp_sequence(duration, bpm=bpm, scale=arp_scale, root=arp_root, wave=arp_wave),
        "groove":    lambda: bb.make_groove_sequence(duration, bpm=int(bpm or 90), template=groove_template),
    }

    if preset in _CONTINUOUS_FN:
        audio = _CONTINUOUS_FN[preset]()
        return _finish(audio, f"glorb_{preset}.wav")

    # ── Glorb (default) ───────────────────────────────────────────
    import random
    audio = np.zeros((int(duration * sample_rate), 2), dtype=np.float32)
    offset, total = 0, 0.0
    gap_lo = bb._knob(bb.KNOB_ENERGY, 0.22, 0.003)
    gap_hi = bb._knob(bb.KNOB_ENERGY, 0.80, 0.06)
    while total < duration:
        signal, _style, _freq = bb.make_blip()
        gap = random.uniform(gap_lo, gap_hi)
        count = min(len(signal), len(audio) - offset)
        audio[offset:offset + count] = signal[:count]
        offset += count + int(gap * sample_rate)
        total += len(signal) / bb.SAMPLE_RATE + gap
        if offset >= len(audio):
            break
    audio = bb._finalise(audio, duration)
    return _finish(audio, "glorb.wav")


@app.route("/ui-pack-zip")
def ui_pack_zip():
    """Return all UI Pack sounds as a ZIP of individual WAV files."""
    with _render_sem:
        return _ui_pack_zip()


def _ui_pack_zip():
    quality = request.args.get("quality", "high")
    if quality not in bb.QUALITY_PRESETS:
        quality = "high"
    sample_rate, subtype, _ = bb.QUALITY_PRESETS[quality]
    bb.SAMPLE_RATE = sample_rate

    start = _render_start()
    sounds = bb.make_ui_pack()
    seconds = sum(map(len, sounds.values())) / sample_rate
    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for name, audio in sounds.items():
            peak = np.max(np.abs(audio))
            if peak > 0:
                np.multiply(audio, 0.9886 / peak, out=audio)
            wav = _wav_bytes(audio, sample_rate, subtype)
            zf.writestr(f"{name}.wav", wav.read())
    del sounds
    zip_buf.seek(0)
    response = send_file(zip_buf, mimetype="application/zip",
                         as_attachment=False, download_name="glorb_ui_pack.zip")
    return _track_response(response, start, seconds, quality, "ui-pack", "continuous", "export")


@app.route("/nature-variants")
def nature_variants():
    from flask import jsonify
    return jsonify(list(bb._NATURE_VARIANTS.keys()))


if __name__ == "__main__":
    print("🎵 Glorb server → http://localhost:5000")
    app.run(debug=False, port=5000)
