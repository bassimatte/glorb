"""Optional asset refresh. Requires Node.js and FFmpeg with libmp3lame."""
from array import array
import io
import json
import subprocess
import wave
from pathlib import Path

from sound_guides import GUIDES

ROOT = Path(__file__).resolve().parent
ENGINE = """
const fs = require('node:fs'), vm = require('node:vm');
const self = {postMessage: ({bytes}) => process.stdout.write(Buffer.from(bytes))};
const context = vm.createContext({self, TextEncoder});
context.importScripts = (...files) => files.forEach(file =>
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, {filename: file}));
context.importScripts('worker.js');
self.onmessage({data: JSON.parse(process.argv[1])});
"""


def render(slug, guide):
    settings = dict(guide.primary.settings, seed=guide.seed, quality='high')
    settings.setdefault('duration', 5)
    wav = subprocess.check_output(['node', '-e', ENGINE, json.dumps(settings)],
                                  cwd=ROOT / 'docs/engine')
    with wave.open(io.BytesIO(wav)) as audio:
        seconds = audio.getnframes() / audio.getframerate()
    target = ROOT / 'docs/examples' / (slug + '.mp3')
    target.parent.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'pipe:0', '-af',
                    'afade=t=in:d=0.005,afade=t=out:st=%.4f:d=0.08,loudnorm=I=-19:TP=-2:LRA=9'
                    % (seconds - .08), '-ar', '44100', '-c:a', 'libmp3lame',
                    '-b:a', '96k', str(target)], input=wav, check=True)
    # Store only a small amplitude envelope for the static illustration.
    pcm = array('h', subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(target), '-ac', '1', '-f', 's16le', '-']))
    peaks = [max(map(abs, pcm[i*len(pcm)//128:(i+1)*len(pcm)//128])) for i in range(128)]
    top = max(peaks)
    if not top:
        raise ValueError(f'Silent preview for {slug}')
    return [max(1, round(32 * (peak/top)**.6)) for peak in peaks]


if __name__ == '__main__':
    envelopes = {slug: render(slug, guide) for slug, guide in GUIDES.items()}
    (ROOT / 'demo_peaks.json').write_text(json.dumps(envelopes, indent=None) + '\n')
