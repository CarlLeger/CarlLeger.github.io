"""GSC ownership guards. Python standard library only; never prints API bodies/secrets."""
import argparse
import datetime as dt
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path, PurePosixPath
import socket
import tarfile
import time
import urllib.error
import urllib.parse
import urllib.request

PROPERTY = "https://carlleger.github.io/"
FILENAME = "googleb636549b1d746c65.html"
BODY = b"google-site-verification: googleb636549b1d746c65.html"
SIZE = 53
SHA256 = "97156846208ead9b3ea31f8e1509b888cc6f601cb0c110ed98ce57bc1c2642ae"
# Copied verbatim from the owner's Google verification dialog during GATE 25.1.
META_TOKEN = "L1PfzJJwmxprbyNPTX3LpNLl86Ic-ivCj_JlSzI0Iwk"
META_TAG = '<meta name="google-site-verification" content="' + META_TOKEN + '" />'
OAUTH_ENV = ("GSC_OAUTH_CLIENT_ID", "GSC_OAUTH_CLIENT_SECRET", "GSC_OAUTH_REFRESH_TOKEN")
MAX_RESPONSE = 262144


class GuardError(Exception):
    def __init__(self, code):
        self.code = code
        super().__init__(code)


def require(condition, code):
    if not condition:
        raise GuardError(code)


def validate_bytes(data):
    require(len(data) == SIZE, "verification_size_mismatch")
    require(hashlib.sha256(data).hexdigest() == SHA256 and data == BODY,
            "verification_content_mismatch")


class Head(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.in_head = False
        self.tokens = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        if tag == "head":
            self.in_head = True
        values = dict(attrs)
        if self.in_head and tag == "meta" and values.get("name") == "google-site-verification":
            self.tokens.append(values.get("content"))

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False


def validate_meta(html):
    require(META_TOKEN in Head(html.decode("utf-8")).tokens, "official_meta_missing_from_head")


def editorial_urls(manifest):
    """Use the explicit content inventory, never glob all .html files."""
    urls = {pair[key] for pair in manifest["pages"] for key in ("en", "fr")}
    require(not any(FILENAME in url for url in urls), "verification_in_editorial_inventory")
    return urls


def validate_assets(read):
    validate_bytes(read(FILENAME, 1024))
    validate_meta(read("index.html", 2 * 1024 * 1024))
    sitemap = read("sitemap.xml", 2 * 1024 * 1024)
    require(FILENAME.encode() not in sitemap, "verification_in_sitemap")
    manifest = json.loads(read("assets/data/language-map.json", MAX_RESPONSE))
    return {"bytes": SIZE, "sha256": SHA256,
            "editorial_urls": len(editorial_urls(manifest)), "official_meta": "present_in_head"}


def validate_directory(root):
    root = Path(root)
    require(root.is_dir(), "site_directory_missing")
    # Directory entries enforce exact case even on case-insensitive filesystems.
    require(FILENAME in {p.name for p in root.iterdir()}, "verification_missing_at_root")

    def read(name, limit):
        path = root / name
        require(path.is_file() and not path.is_symlink(), "asset_missing_or_symlink")
        require(path.stat().st_size <= limit, "asset_too_large")
        return path.read_bytes()

    return validate_assets(read)


def validate_artifact(path):
    """Inspect the actual Pages artifact.tar without extracting untrusted paths."""
    with tarfile.open(path, "r:*") as archive:
        members = {}
        for member in archive.getmembers():
            name = PurePosixPath(member.name)
            require(not name.is_absolute() and ".." not in name.parts, "unsafe_artifact_path")
            key = str(name)
            require(key not in members, "duplicate_artifact_path")
            members[key] = member

        def read(name, limit):
            member = members.get(name)
            require(member is not None and member.isfile(), "artifact_asset_missing")
            require(member.size <= limit, "artifact_asset_too_large")
            with archive.extractfile(member) as stream:
                return stream.read(limit + 1)

        return validate_assets(read)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def request(url, *, data=None, headers=None, attempts=3, opener=None, sleep=time.sleep):
    """Retry only transport failures, 429 and 5xx. Never follow redirects."""
    require(1 <= attempts <= 3, "invalid_retry_bound")
    opener = opener or urllib.request.build_opener(NoRedirect)
    for attempt in range(attempts):
        try:
            req = urllib.request.Request(url, data=data, headers=headers or {})
            try:
                response = opener.open(req, timeout=15)
            except urllib.error.HTTPError as error:
                response = error
            with response:
                status = response.code
                body = response.read(MAX_RESPONSE + 1)
                require(len(body) <= MAX_RESPONSE, "http_response_too_large")
                location = response.headers.get("Location")
            if status == 429 or 500 <= status <= 599:
                if attempt + 1 == attempts:
                    raise GuardError("remote_service_unavailable")
            else:
                return status, body, location
        except (urllib.error.URLError, TimeoutError, socket.timeout, ConnectionError, OSError):
            if attempt + 1 == attempts:
                raise GuardError("network_unavailable") from None
        sleep(2 ** attempt)


def public_file(fetch=request):
    status, body, location = fetch(PROPERTY + FILENAME)
    require(not location and not 300 <= status < 400, "public_redirect")
    require(status == 200, "public_http_" + str(status))
    validate_bytes(body)
    return {"status": "ok", "http_status": status, "bytes": SIZE, "sha256": SHA256}


def public_meta(fetch=request):
    status, body, location = fetch(PROPERTY)
    require(status == 200 and not location, "homepage_http_failure")
    validate_meta(body)
    return {"status": "ok", "official_meta": "present_in_initial_html"}


def api_json(url, fetch, *, data=None, headers=None, auth=False):
    status, body, location = fetch(url, data=data, headers=headers)
    require(not location and not 300 <= status < 400, "api_redirect")
    if status == 401 or (auth and status in (400, 403)):
        raise GuardError("google_authentication_failure")
    require(status != 403, "google_api_or_permission_failure")
    require(status == 200, "google_api_http_" + str(status))
    try:
        return json.loads(body)
    except (ValueError, UnicodeError):
        raise GuardError("google_api_invalid_response") from None


def check_permission(sites):
    site = next((s for s in sites.get("siteEntry", []) if s.get("siteUrl") == PROPERTY), None)
    require(site is not None, "google_property_not_accessible")
    require(site.get("permissionLevel") == "siteOwner", "google_ownership_permission_lost")


def monitor_gsc(environ=None, fetch=request, today=None):
    environ = os.environ if environ is None else environ
    values = [environ.get(key, "") for key in OAUTH_ENV]
    if not any(values):
        return {"status": "not_configured", "note": "GitHub has no GSC credentials; MCP access is separate."}
    require(all(values), "google_credentials_incomplete")
    form = dict(zip(("client_id", "client_secret", "refresh_token"), values))
    form["grant_type"] = "refresh_token"
    auth = api_json("https://oauth2.googleapis.com/token", fetch,
                    data=urllib.parse.urlencode(form).encode(),
                    headers={"Content-Type": "application/x-www-form-urlencoded"}, auth=True)
    token = auth.get("access_token")
    require(isinstance(token, str) and bool(token), "google_authentication_failure")
    headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
    endpoint = "https://www.googleapis.com/webmasters/v3/sites"
    check_permission(api_json(endpoint, fetch, headers=headers))
    # Explicit dates and final data, with enough rows to cover all 14 days.
    today = today or dt.datetime.now(dt.timezone.utc).date()
    start, end = today - dt.timedelta(days=16), today - dt.timedelta(days=3)
    query = {"startDate": str(start), "endDate": str(end), "dimensions": ["date"],
             "dataState": "final", "type": "web", "rowLimit": 14}
    result = api_json(endpoint + "/" + urllib.parse.quote(PROPERTY, safe="") + "/searchAnalytics/query",
                      fetch, data=json.dumps(query).encode(), headers=headers)
    try:
        dates = [str(dt.date.fromisoformat(row["keys"][0]))
                 for row in result.get("rows", []) if row.get("keys")]
    except (ValueError, TypeError):
        raise GuardError("google_api_invalid_response") from None
    return {"status": "ok" if dates else "data_availability_unknown", "permission": "siteOwner",
            "performance_access": "ok", "latest_returned_final_date": max(dates, default=None),
            "note": "Empty rows never prove zero traffic or lost ownership."}


def monitor():
    checks = {}
    for name, function in (("public_file", public_file), ("public_meta", public_meta), ("gsc", monitor_gsc)):
        try:
            checks[name] = function()
        except GuardError as error:
            checks[name] = {"status": "failed", "code": error.code}
        except Exception:
            # Do not disclose Google responses or local credential values in a traceback.
            checks[name] = {"status": "failed", "code": "unexpected_monitor_response"}
    return checks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    directory = commands.add_parser("validate")
    directory.add_argument("--root", type=Path, default=Path.cwd())
    artifact = commands.add_parser("artifact")
    artifact.add_argument("path", type=Path)
    commands.add_parser("monitor")
    args = parser.parse_args()
    failed = False
    try:
        if args.command == "validate":
            result = validate_directory(args.root)
        elif args.command == "artifact":
            result = validate_artifact(args.path)
        else:
            result = monitor()
            failed = any(item["status"] == "failed" for item in result.values())
    except GuardError as error:
        result, failed = {"status": "failed", "code": error.code}, True
    except Exception:
        result, failed = {"status": "failed", "code": "invalid_input_or_configuration"}, True
    report = json.dumps(result, indent=2)
    print(report)
    if args.command == "monitor" and result.get("gsc", {}).get("status") in (
            "not_configured", "data_availability_unknown"):
        print("::warning::GSC API monitoring is not configured or returned no final rows; see summary.")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write("## GSC ownership: " + args.command + "\n\n```json\n" + report + "\n```\n")
    if failed:
        print("::error::GSC ownership guard failed. Inspect the classified result and recovery runbook.")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
