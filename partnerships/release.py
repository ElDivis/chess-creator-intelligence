"""Verify the actual gate, install the encrypted edition if necessary and check KV readback."""
import hashlib
import http.client
import json
import os
from pathlib import Path
import time

HOST = "chess-creator-intelligence.pages.dev"
ORIGIN = "https://" + HOST
manifest = json.loads(Path("sealed/manifest.json").read_text())
digest = manifest["sha256"]
admin = os.environ.get("TIKTOK_ADMIN_KEY")
if not admin:
    raise RuntimeError("Storage credentials missing")


def request(method, path, body=b"", headers=None):
    connection = http.client.HTTPSConnection(HOST, timeout=40)
    try:
        connection.request(method, path, body, headers or {})
        response = connection.getresponse()
        return response.status, response.read(500000), response.headers
    finally:
        connection.close()


def probe():
    status, page, h = request("GET", "/partnerships/")
    expected_page = Path("partnerships/index.html").read_bytes().replace(b"PUBLIC_SALT", manifest["salt"].encode())
    if status != 200 or expected_page != page:
        return False
    if "media-src blob:" not in h.get("Content-Security-Policy", "") or "no-store" not in h.get("Cache-Control", "") or "frame-ancestors 'none'" not in h.get("Content-Security-Policy", ""):
        return False
    for name in ("app.js", "model.js", "app.css", "access.js", "language.js", "updates.js", "video.js", "video-analysis.js", "facefinder.bin", "batch.js", "learning.js"):
        code, asset, _ = request("GET", "/partnerships/" + name)
        if code != 200 or asset != Path("partnerships", name).read_bytes():
            return False
    for name in ("index.html", "entry.js", "preview.js", "desk.css"):
        path = "/partnerships/demo/" + ("" if name == "index.html" else name)
        code, asset, h = request("GET", path)
        if code != 200 or asset != Path("site/partnerships/demo", name).read_bytes() or "no-store" not in h.get("Cache-Control", ""):
            return False
    if request("POST", "/api/partnerships/capture", b"{}")[0] != 403:
        raise RuntimeError("Capture endpoint must deny anonymous requests")
    route = "/api/partnerships/open"
    for filename in sorted(Path("site/partnerships/personal").iterdir()):
        name = "" if filename.name == "index.html" else filename.name
        code, asset, h = request("GET", "/partnerships/personal/" + name)
        if code != 200 or asset != filename.read_bytes() or "no-store" not in h.get("Cache-Control", ""):
            return False
    code, body, _ = request("POST", "/api/partnerships/personal", b'{"op":"session"}', {
        "Origin": ORIGIN, "Content-Type": "application/json", "Authorization": "Bearer " + os.urandom(32).hex()})
    if code != 401 or body:
        raise RuntimeError("Personal access check failed")
    for origin, expected in [(ORIGIN, 401), ("https://example.invalid", 403)]:
        code, body, h = request("POST", route, os.urandom(32), {
            "Content-Type": "application/octet-stream", "Origin": origin})
        if code != expected or body or "no-store" not in h.get("Cache-Control", ""):
            raise RuntimeError("Access check failed, HTTP %s" % code)
    if request("POST", route, os.urandom(32), {"Content-Type": "application/octet-stream", "Origin": ORIGIN,
                                              "X-Workspace-Demo": "1"})[0] != 401:
        raise RuntimeError("Demo access check failed")
    if request("GET", route)[0] != 405 or request("POST", "/api/partnerships/install")[0] != 403:
        raise RuntimeError("Unexpected public route")
    print("Private entry and demo verified, bad credentials and foreign origin denied", flush=True)
    return True


def check_team():
    headers = {"Authorization": "Bearer " + admin, "X-Release": digest, "X-Team-Check": "1"}
    code, _, _ = request("POST", "/api/partnerships/install", headers={**headers, "X-Private-Check": "1"})
    if code != 200:
        raise RuntimeError("Personal encrypted persistence check failed")
    print("Personal workspace verified, anonymous access denied, encrypted storage round trip OK", flush=True)
    code, body, _ = request("POST", "/api/partnerships/install", headers=headers)
    if code != 200:
        raise RuntimeError("Team deployment check unavailable, HTTP %s" % code)
    result = json.loads(body)
    flags = ("access", "permissions", "key", "database", "schema", "jobs")
    if not all(isinstance(result.get(key), bool) for key in flags):
        raise RuntimeError("Unexpected deployment status")
    for key in flags:
        print("Team setup", key, "configured" if result[key] else "pending", flush=True)
    # Access may handle the request before it reaches the Worker. Never follow
    # login redirects with credentials or print the response contents.
    code, page, _ = request("GET", "/partnerships/team/")
    if code == 200:
        if page != Path("partnerships/team/index.html").read_bytes():
            raise RuntimeError("Unexpected team page")
        for name in ("desk.css", "desk.js", "client.js", "domain.js", "reports.js", "contract.js"):
            status, asset, _ = request("GET", "/partnerships/team/" + name)
            if status != 200 or asset != Path("partnerships/team", name).read_bytes():
                raise RuntimeError("Team asset mismatch " + name)
        print("Team UI verified against deployed files", flush=True)
    elif code not in (301, 302, 303, 307, 308, 401, 403):
        raise RuntimeError("Unexpected team page status %s" % code)
    for path in ("team", "job"):
        status, _, _ = request("POST", "/api/partnerships/" + path, b'{"op":"session"}',
                               {"Origin": ORIGIN, "Content-Type": "application/json"})
        if status not in (301, 302, 303, 307, 308, 401, 403, 404) and not (
                path == "team" and status == 503 and not all(result[key] for key in flags[:-1])):
            raise RuntimeError("Unexpected anonymous response on %s, HTTP %s" % (path, status))
        print("Anonymous", path, "request denied, HTTP", status, flush=True)
    if not all(result[key] for key in flags[:-1]):
        print("::warning::Team workspace requires additional configuration. Private reports remain independent.")


def install(artifact, prefix):
    digest = artifact["sha256"]
    label = "Private encrypted edition" if prefix == "part" else "Encrypted monthly history"
    headers = {"Authorization": "Bearer " + admin, "X-Release": digest, "Content-Type": "application/octet-stream"}
    path = "/api/partnerships/install"
    uploaded = False
    for attempt in range(19):
        status, data, _ = request("POST", path, headers=headers)
        if status == 200 and data == digest.encode():
            print(label, "verified by SHA-256 after storage readback", flush=True)
            return
        if status == 428 and not uploaded:
            payload = b"".join(Path("sealed", f"{prefix}-{i:03}.bin").read_bytes() for i in range(artifact["parts"]))
            if len(payload) != artifact["size"] or hashlib.sha256(payload).hexdigest() != digest:
                raise RuntimeError("Edition integrity failure")
            status, _, _ = request("POST", path, payload, headers)
            if status not in (200, 202):
                raise RuntimeError("Encrypted write failed, HTTP %s" % status)
            print("Encrypted edition installed. Waiting for replication.", flush=True)
            uploaded = True
        elif status not in (409, 428, 503):
            raise RuntimeError("Private storage unavailable, HTTP %s" % status)
        time.sleep(6)
    raise RuntimeError("Readback timed out")


for _ in range(15):
    if probe():
        install(manifest, "part")
        history = Path("sealed/history.json")
        if history.exists():
            backfill = json.loads(history.read_text())
            if backfill["edition"] != digest:
                raise RuntimeError("History belongs to another edition")
            install(backfill, "history")
        check_team()
        break
    time.sleep(5)
else:
    raise RuntimeError("The new login shell and access controls are not yet visible")
