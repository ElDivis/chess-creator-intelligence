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
        return response.status, response.read(50000), response.headers
    finally:
        connection.close()


def probe():
    status, page, h = request("GET", "/partnerships/")
    if status != 200 or manifest["salt"].encode() not in page:
        return False
    if "no-store" not in h.get("Cache-Control", "") or "frame-ancestors 'none'" not in h.get("Content-Security-Policy", ""):
        return False
    for name in ("app.js", "model.js", "app.css"):
        code, asset, _ = request("GET", "/partnerships/" + name)
        if code != 200 or asset != Path("partnerships", name).read_bytes()[:50000]:
            return False
    route = "/api/partnerships/open"
    for origin, expected in [(ORIGIN, 401), ("https://example.invalid", 403)]:
        code, body, h = request("POST", route, os.urandom(32), {
            "Content-Type": "application/octet-stream", "Origin": origin})
        if code != expected or body or "no-store" not in h.get("Cache-Control", ""):
            raise RuntimeError("Access check failed, HTTP %s" % code)
    if request("GET", route)[0] != 405 or request("POST", "/api/partnerships/install")[0] != 403:
        raise RuntimeError("Unexpected public route")
    print("Private entry verified, bad credentials and foreign origin denied", flush=True)
    return True


def install():
    headers = {"Authorization": "Bearer " + admin, "X-Release": digest, "Content-Type": "application/octet-stream"}
    path = "/api/partnerships/install"
    uploaded = False
    for attempt in range(19):
        status, data, _ = request("POST", path, headers=headers)
        if status == 200 and data == digest.encode():
            print("Private encrypted edition verified by SHA-256 after storage readback", flush=True)
            return
        if status == 428 and not uploaded:
            payload = b"".join(Path("sealed", f"part-{i:03}.bin").read_bytes() for i in range(manifest["parts"]))
            if hashlib.sha256(payload).hexdigest() != digest:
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
        install()
        break
    time.sleep(5)
else:
    raise RuntimeError("The new login shell and access controls are not yet visible")
