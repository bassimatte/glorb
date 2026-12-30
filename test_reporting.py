import os
import unittest
from unittest.mock import patch

from server import app


class ReportingConfigTests(unittest.TestCase):
    def test_only_dev_exposes_valid_public_dsn(self):
        public = "https://" + "a" * 32 + "@o1.ingest.de.sentry.io/123"
        for branch, sha, dsn, enabled in [
            ("dev", "abcdef1", public, True),
            ("main", "abcdef1", public, False),
            ("dev", "unknown", public, False),
            ("dev", "abcdef1", public.replace("@", ":secret@"), False),
            ("dev", "abcdef1", public.replace("sentry.io", "example.org"), False),
            ("dev", "abcdef1", "", False),
        ]:
            with self.subTest(branch=branch, enabled=enabled), patch.dict(os.environ, {
                "RAILWAY_GIT_BRANCH":branch, "GITHUB_BRANCH":"dev",
                "RAILWAY_GIT_COMMIT_SHA":sha, "GLORB_SENTRY_DSN":dsn,
            }):
                html = app.test_client().get("/").get_data(as_text=True)
                self.assertEqual('data-dsn=' in html, enabled)
                if enabled:
                    self.assertIn(public, html)
                self.assertNotIn(":secret@", html)
