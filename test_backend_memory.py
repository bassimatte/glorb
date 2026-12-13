import io
import unittest
import zipfile
from unittest.mock import patch

import numpy as np
import soundfile as sf

import main
import server


class BackendMemoryTests(unittest.TestCase):
    def setUp(self):
        self.client = server.app.test_client()
        for key in ("SAMPLE_RATE", "KNOB_ENERGY", "KNOB_BRIGHTNESS", "KNOB_CHAOS"):
            self.addCleanup(setattr, main, key, getattr(main, key))

    def test_limiter_block_boundaries(self):
        audio = np.random.default_rng(42).normal(size=(513, 2)).astype("f")
        for lookahead in (5, 5.1):
            expected = main.lookahead_limiter(audio, lookahead_ms=lookahead)
            with patch.object(main, "_BLOCK_FRAMES", 256):
                actual = main.lookahead_limiter(audio, lookahead_ms=lookahead)
            np.testing.assert_array_equal(actual, expected)

    def test_dither_bounded_and_float_untouched(self):
        audio = np.zeros((65537, 2), dtype="f")
        with patch.object(np.random, "uniform", wraps=np.random.uniform) as draw:
            server._apply_tpdf_dither(audio, "FLOAT")
            draw.assert_not_called()
            server._apply_tpdf_dither(audio, "PCM_16")
            self.assertEqual([c.args[2][0] for c in draw.call_args_list],
                             [65536, 65536, 1, 1])
        self.assertLessEqual(np.abs(audio).max(), 2 / 65536)
        self.assertAlmostEqual(float(audio.std()) * 32768, 1 / np.sqrt(6), delta=0.01)

    def test_cleanup_after_close_only_for_long_renders(self):
        with patch.object(server, "_trim") as trim, patch.object(server, "_TRIM_MIN", 2):
            for duration in (1, 2):
                response = self.client.post("/generate", json={"duration": duration})
                self.assertEqual(response.status_code, 200)
                trim.assert_not_called()
                response.close()
                self.assertEqual(trim.call_count, duration - 1)

    def test_quality_and_playback(self):
        for quality, (rate, subtype, _) in main.QUALITY_PRESETS.items():
            for mode in ("continuous", "arp", "groove"):
                with self.subTest(quality=quality, mode=mode):
                    with self.client.post("/generate", json={
                        "duration": 1, "quality": quality, "playback": mode,
                    }) as response:
                        self.assertEqual(response.status_code, 200)
                        info = sf.info(io.BytesIO(response.data))
                        self.assertEqual((info.samplerate, info.subtype, info.channels),
                                         (rate, subtype, 2))

    def test_zip(self):
        with self.client.get("/ui-pack-zip") as response:
            with zipfile.ZipFile(io.BytesIO(response.data)) as archive:
                self.assertTrue(archive.namelist())
                self.assertIsNone(archive.testzip())
