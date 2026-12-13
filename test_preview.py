import io
import unittest
from unittest.mock import patch

import numpy as np
import soundfile as sf

import main
import server


class PreviewTests(unittest.TestCase):
    def setUp(self):
        self.client = server.app.test_client()
        for key in ("SAMPLE_RATE", "KNOB_ENERGY", "KNOB_BRIGHTNESS", "KNOB_CHAOS"):
            self.addCleanup(setattr, main, key, getattr(main, key))

    def test_preview_profile_for_every_preset(self):
        for preset in main.SOUND_PRESETS:
            playback = "arp" if preset == "synth" else "continuous"
            with self.subTest(preset=preset):
                self.check_preview(preset, playback)
        self.check_preview("glorb", "groove")

    def check_preview(self, preset, playback):
        with self.client.post("/generate", json={
            "preview": True, "duration": 120, "quality": "float",
            "preset": preset, "playback": playback,
        }) as response:
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(response.data), 176444)
            with sf.SoundFile(io.BytesIO(response.data)) as wav:
                self.assertEqual((wav.samplerate, wav.channels, wav.subtype),
                                 (22050, 2, "PCM_16"))
                self.assertEqual(wav.frames, 44100)
                self.assertTrue(np.isfinite(wav.read()).all())

    def test_preview_does_not_change_export(self):
        self.check_preview("retro", "continuous")
        with self.client.post("/generate", json={
            "preview": False, "mode": "retro", "duration": 3, "quality": "studio",
        }) as response:
            info = sf.info(io.BytesIO(response.data))
            self.assertEqual((info.samplerate, info.frames, info.subtype),
                             (48000, 144000, "PCM_24"))

    def test_flask_slider_and_render_follow_server_limit(self):
        with patch.object(server, "_MAX_DURATION", 1):
            self.assertIn(b'id="slider-dur" min="1" max="1"', self.client.get("/").data)
            with self.client.post("/generate", json={"duration": 120}) as response:
                self.assertEqual(sf.info(io.BytesIO(response.data)).duration, 1)
