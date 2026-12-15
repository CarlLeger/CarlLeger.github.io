"""All failures use temporary files or mocked HTTP/Google responses; no live requests."""
import contextlib
import datetime as dt
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import Mock, patch
import urllib.error

MODULE = Path(__file__).resolve().parents[1] / "scripts" / "gsc_ownership.py"
spec = importlib.util.spec_from_file_location("gsc", MODULE)
gsc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gsc)


class Assets(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="gsc-fixture-")
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / gsc.FILENAME).write_bytes(gsc.BODY)
        self.home = ("<html><head>" + gsc.META_TAG + "</head><body></body></html>").encode()
        (self.root / "index.html").write_bytes(self.home)
        (self.root / "sitemap.xml").write_text("<urlset/>", encoding="utf-8")
        (self.root / "assets/data").mkdir(parents=True)
        self.manifest = self.root / "assets/data/language-map.json"
        self.manifest.write_text(json.dumps({"pages": [{"en": "/", "fr": "/fr/"}]}))

    def assert_failure(self, code, function, *args):
        with self.assertRaises(gsc.GuardError) as caught:
            function(*args)
        self.assertEqual(caught.exception.code, code)

    def archive(self, omitted=(), overrides=None):
        target = self.root / "fixture.tar"
        overrides = overrides or {}
        with tarfile.open(target, "w") as tar:
            for name in [gsc.FILENAME, "index.html", "sitemap.xml", "assets/data/language-map.json"]:
                if name in omitted:
                    continue
                body = overrides.get(name, (self.root / name).read_bytes())
                info = tarfile.TarInfo("./" + name)
                info.size = len(body)
                tar.addfile(info, io.BytesIO(body))
        return target

    def test_valid_source_and_editorial_exclusion(self):
        result = gsc.validate_directory(self.root)
        self.assertEqual(result["editorial_urls"], 2)
        self.assertEqual(result["sha256"], gsc.SHA256)

    def test_missing_file(self):
        (self.root / gsc.FILENAME).unlink()
        self.assert_failure("verification_missing_at_root", gsc.validate_directory, self.root)

    def test_modified_content_same_size(self):
        (self.root / gsc.FILENAME).write_bytes(b"X" + gsc.BODY[1:])
        self.assert_failure("verification_content_mismatch", gsc.validate_directory, self.root)

    def test_renamed_file(self):
        (self.root / gsc.FILENAME).rename(self.root / "renamed.html")
        self.assert_failure("verification_missing_at_root", gsc.validate_directory, self.root)

    def test_filename_case_is_exact(self):
        (self.root / gsc.FILENAME).rename(self.root / "temporary-name")
        (self.root / "temporary-name").rename(self.root / gsc.FILENAME.upper())
        self.assert_failure("verification_missing_at_root", gsc.validate_directory, self.root)

    def test_wrong_location(self):
        (self.root / "subdir").mkdir()
        (self.root / gsc.FILENAME).rename(self.root / "subdir" / gsc.FILENAME)
        self.assert_failure("verification_missing_at_root", gsc.validate_directory, self.root)

    def test_encoding_change(self):
        (self.root / gsc.FILENAME).write_bytes(b"\xef\xbb\xbf" + gsc.BODY)
        self.assert_failure("verification_size_mismatch", gsc.validate_directory, self.root)

    def test_sitemap_inclusion(self):
        (self.root / "sitemap.xml").write_text(gsc.PROPERTY + gsc.FILENAME)
        self.assert_failure("verification_in_sitemap", gsc.validate_directory, self.root)

    def test_editorial_inventory_inclusion(self):
        self.manifest.write_text(json.dumps({"pages": [{"en": "/" + gsc.FILENAME, "fr": "/fr/"}]}))
        self.assert_failure("verification_in_editorial_inventory", gsc.validate_directory, self.root)

    def test_official_meta_in_initial_head(self):
        gsc.validate_meta(self.home)
        for html in [b"<head></head>", ("<head></head><body>" + gsc.META_TAG).encode(),
                     ("<head><!--" + gsc.META_TAG + "--></head>").encode(),
                     ("<head><script>const tag='" + gsc.META_TAG + "';</script></head>").encode()]:
            with self.subTest(html=html):
                self.assert_failure("official_meta_missing_from_head", gsc.validate_meta, html)

    def test_valid_pages_artifact(self):
        self.assertEqual(gsc.validate_artifact(self.archive())["sha256"], gsc.SHA256)

    def test_missing_in_generated_artifact(self):
        self.assert_failure("artifact_asset_missing", gsc.validate_artifact, self.archive(omitted=[gsc.FILENAME]))

    def test_jekyll_content_transformation(self):
        self.assert_failure("verification_content_mismatch", gsc.validate_artifact,
                            self.archive(overrides={gsc.FILENAME: b"X" + gsc.BODY[1:]}))

    def test_artifact_path_traversal(self):
        path = self.archive()
        with tarfile.open(path, "a") as tar:
            info = tarfile.TarInfo("../escape")
            tar.addfile(info, io.BytesIO())
        self.assert_failure("unsafe_artifact_path", gsc.validate_artifact, path)

    def test_artifact_symlink(self):
        path = self.archive(omitted=[gsc.FILENAME])
        with tarfile.open(path, "a") as tar:
            info = tarfile.TarInfo(gsc.FILENAME)
            info.type, info.linkname = tarfile.SYMTYPE, "index.html"
            tar.addfile(info)
        self.assert_failure("artifact_asset_missing", gsc.validate_artifact, path)


class Response(io.BytesIO):
    def __init__(self, body=gsc.BODY, code=200, headers=None):
        super().__init__(body)
        self.code, self.headers = code, headers or {}


class Monitoring(unittest.TestCase):
    def test_public_positive(self):
        self.assertEqual(gsc.public_file(lambda url: (200, gsc.BODY, None))["status"], "ok")

    def test_http_404(self):
        with self.assertRaisesRegex(gsc.GuardError, "public_http_404"):
            gsc.public_file(lambda url: (404, b"Not found", None))

    def test_unexpected_redirect(self):
        with self.assertRaisesRegex(gsc.GuardError, "public_redirect"):
            gsc.public_file(lambda url: (302, b"", "https://example.invalid/"))
        self.assertIsNone(gsc.NoRedirect().redirect_request(None, None, 302, None, {}, "https://example.invalid/"))

    def test_wrong_public_body(self):
        with self.assertRaisesRegex(gsc.GuardError, "verification_content_mismatch"):
            gsc.public_file(lambda url: (200, b"X" + gsc.BODY[1:], None))

    def test_transient_network_failure_recovers(self):
        opener = Mock()
        opener.open.side_effect = [urllib.error.URLError("temporary"), Response()]
        sleep = Mock()
        self.assertEqual(gsc.request(gsc.PROPERTY, opener=opener, sleep=sleep)[0], 200)
        self.assertEqual(opener.open.call_count, 2)
        sleep.assert_called_once_with(1)

    def test_network_failure_bounded_and_distinct_from_ownership(self):
        opener = Mock()
        opener.open.side_effect = urllib.error.URLError("secret-canary")
        sleep = Mock()
        with self.assertRaisesRegex(gsc.GuardError, "^network_unavailable$"):
            gsc.request(gsc.PROPERTY, opener=opener, sleep=sleep)
        self.assertEqual(opener.open.call_count, 3)
        self.assertEqual(sleep.call_count, 2)

    def test_transient_service_failure_bounded(self):
        opener = Mock()
        opener.open.side_effect = [Response(b"", 503) for _ in range(3)]
        with self.assertRaisesRegex(gsc.GuardError, "remote_service_unavailable"):
            gsc.request(gsc.PROPERTY, opener=opener, sleep=Mock())
        self.assertEqual(opener.open.call_count, 3)

    def test_permanent_http_failure_not_retried(self):
        opener = Mock()
        opener.open.return_value = Response(b"", 404)
        self.assertEqual(gsc.request(gsc.PROPERTY, opener=opener, sleep=Mock())[0], 404)
        opener.open.assert_called_once()

    def test_gsc_not_configured_is_explicit(self):
        self.assertEqual(gsc.monitor_gsc({})["status"], "not_configured")

    def gsc_fetch(self, permission="siteOwner", rows=True):
        values = [{"access_token": "token-canary"},
                  {"siteEntry": [{"siteUrl": gsc.PROPERTY, "permissionLevel": permission}]},
                  {"rows": [{"keys": ["2026-12-12"]}]} if rows else {}]
        return Mock(side_effect=[(200, json.dumps(v).encode(), None) for v in values])

    def credentials(self):
        return dict(zip(gsc.OAUTH_ENV, ["client-canary", "secret-canary", "refresh-canary"]))

    def test_gsc_authorized_read_only_reports(self):
        fetch = self.gsc_fetch()
        result = gsc.monitor_gsc(self.credentials(), fetch=fetch, today=dt.date(2026, 12, 15))
        self.assertEqual(result["permission"], "siteOwner")
        self.assertEqual(result["performance_access"], "ok")
        self.assertNotIn("canary", json.dumps(result))
        query = json.loads(fetch.call_args.kwargs["data"])
        self.assertEqual(query["dataState"], "final")
        self.assertEqual(query["rowLimit"], 14)

    def test_mocked_loss_of_search_console_permissions(self):
        with self.assertRaisesRegex(gsc.GuardError, "google_ownership_permission_lost"):
            gsc.monitor_gsc(self.credentials(), fetch=self.gsc_fetch("siteUnverifiedUser"))

    def test_wrong_or_removed_property(self):
        with self.assertRaisesRegex(gsc.GuardError, "google_property_not_accessible"):
            gsc.check_permission({"siteEntry": []})

    def test_auth_error_is_not_ownership_failure(self):
        fetch = Mock(return_value=(400, b'{"error":"invalid_grant"}', None))
        with self.assertRaisesRegex(gsc.GuardError, "google_authentication_failure"):
            gsc.monitor_gsc(self.credentials(), fetch=fetch)

    def test_api_error_is_not_ownership_failure(self):
        fetch = Mock(side_effect=[(200, b'{"access_token":"token-canary"}', None), (403, b"", None)])
        with self.assertRaisesRegex(gsc.GuardError, "google_api_or_permission_failure"):
            gsc.monitor_gsc(self.credentials(), fetch=fetch)

    def test_empty_performance_is_not_zero_traffic_or_ownership_loss(self):
        result = gsc.monitor_gsc(self.credentials(), fetch=self.gsc_fetch(rows=False))
        self.assertEqual(result["status"], "data_availability_unknown")
        self.assertEqual(result["performance_access"], "ok")

    def test_exception_details_and_secrets_never_printed(self):
        with patch.object(gsc, "public_file", return_value={"status": "ok"}), \
             patch.object(gsc, "public_meta", return_value={"status": "ok"}), \
             patch.object(gsc, "monitor_gsc", side_effect=ValueError("secret-canary")), \
             patch("sys.argv", ["gsc_ownership.py", "monitor"]), \
             patch.dict(gsc.os.environ, {}, clear=True), contextlib.redirect_stdout(io.StringIO()) as output:
            self.assertEqual(gsc.main(), 1)
        self.assertNotIn("canary", output.getvalue())
        self.assertIn("unexpected_monitor_response", output.getvalue())


if __name__ == "__main__":
    unittest.main()
