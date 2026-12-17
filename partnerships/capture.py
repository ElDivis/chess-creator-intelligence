"""Authorized Instagram owner ingestion. Never fetch Business Discovery, embeds or arbitrary links."""
import hashlib
import http.client
import json
import os
import re
import secrets
import shutil
import signal
import subprocess
import tempfile
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request

ROOT = Path(__file__).resolve().parent
HOST = 'chess-creator-intelligence.pages.dev'
LIMIT = 64 * 1024**2
BUDGET = 95


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def service(body):
    # Pages can briefly serve the previous worker while a deployment propagates.
    # Use the same fixed production host as release.py. Do not follow redirects or print response bodies.
    headers = {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + os.environ['TIKTOK_ADMIN_KEY']}
    for delay in (0, 3, 5, 8):
        time.sleep(delay)
        conn = http.client.HTTPSConnection(HOST, timeout=10)
        try:
            conn.request('POST', '/api/partnerships/capture', json.dumps(body).encode(), headers)
            res = conn.getresponse()
            status = res.status
            if status == 200 and res.getheader('Content-Type', '').startswith('application/json'):
                data = json.loads(res.read(2_000_000))
                if isinstance(data, dict):
                    return data
        except (OSError, ValueError, http.client.HTTPException):
            status = 0
        finally:
            conn.close()
        print(f"Editorial service · {body['op']} · HTTP {status}", flush=True)
        if status in (401, 403, 409, 413, 422):
            break
    raise RuntimeError('service')


def media_key(row):
    if (row.get('media_type') != 'VIDEO' or row.get('media_product_type') != 'REELS'
            or str(row.get('username') or '').lower() != 'eldivis'):
        return None
    u = urlsplit(row.get('permalink') or '')
    m = re.fullmatch(r'/(?:p|reels?)/([\w-]{5,96})/?', u.path, re.ASCII)
    if not m or u.scheme != 'https' or u.netloc not in ('www.instagram.com', 'instagram.com'):
        return None
    return hashlib.sha256(('CCI/clip/1/instagram_' + m[1]).encode()).hexdigest()


def trusted(url):
    u = urlsplit(url)
    return (u.scheme == 'https' and u.hostname and u.netloc == u.hostname
            and re.fullmatch(r'[a-z0-9.-]+\.(?:cdninstagram\.com|fbcdn\.net)', u.hostname)
            and not u.fragment)


def fetch_video(url, deadline):
    if not trusted(url):
        raise ValueError('host')
    # No Graph credentials, cookies, redirect following or saving the signed URL.
    with build_opener(NoRedirect()).open(Request(url), timeout=12) as res:
        if res.status != 200 or res.headers.get_content_type() not in ('video/mp4', 'application/octet-stream'):
            raise ValueError('type')
        if int(res.headers.get('Content-Length', 0)) > LIMIT:
            raise ValueError('size')
        content = bytearray()
        while len(content) <= LIMIT and time.monotonic() < deadline:
            chunk = res.read(512 * 1024)
            if not chunk:
                if content[4:8] != b'ftyp':
                    raise ValueError('video')
                return content
            content.extend(chunk)
    raise ValueError('size or time')


def measure(blob, deadline, mime='video/mp4'):
    """Feed only these bytes to a clean local browser using the same code as interactive reviews."""
    nonce = '/' + secrets.token_hex(24) + '/'
    output = []
    chrome = shutil.which('google-chrome')
    if not chrome:
        raise RuntimeError('No browser')
    resources = {
        '': ('text/html', b'<!doctype html><script type=module src="run.js"></script>'),
        'clip': (mime, blob),
        'run.js': ('text/javascript', (ROOT / 'measure.mjs').read_bytes()),
    }
    for name in ('learning.js', 'video-analysis.js', 'video.js', 'facefinder.bin'):
        resources[name] = ('application/octet-stream' if name.endswith('.bin') else 'text/javascript',
                           (ROOT / name).read_bytes())

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            if not self.path.startswith(nonce) or self.path[len(nonce):] not in resources:
                return self.send_error(404)
            kind, value = resources[self.path[len(nonce):]]
            self.send_response(200)
            self.send_header('Content-Type', kind)
            self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'self'; connect-src 'self'; media-src blob:; frame-ancestors 'none'")
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(value)))
            self.end_headers()
            self.wfile.write(value)

        def do_POST(self):
            n = int(self.headers.get('Content-Length', '0'))
            if self.path != nonce + 'done' or not 1 <= n < 180 or self.headers.get('Origin') != origin:
                return self.send_error(403)
            output.append(json.loads(self.rfile.read(n)))
            self.send_response(204)
            self.end_headers()

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp, ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        server.timeout = .3
        origin = 'http://127.0.0.1:' + str(server.server_port)
        clean = {'HOME': tmp, 'TMPDIR': tmp, 'PATH': os.environ['PATH'], 'LANG': 'C.UTF-8'}
        proc = subprocess.Popen([chrome, '--headless', '--no-first-run', '--disable-background-networking',
                                 '--disable-sync', '--disable-extensions', '--disable-default-apps',
                                 '--user-data-dir=' + tmp + '/profile', origin + nonce],
                                start_new_session=True, env=clean, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            while not output and time.monotonic() < deadline and proc.poll() is None:
                server.handle_request()
        finally:
            try:
                os.killpg(proc.pid, signal.SIGTERM)
                proc.wait(timeout=3)
            except (subprocess.TimeoutExpired, ProcessLookupError):
                if proc.poll() is None:
                    os.killpg(proc.pid, signal.SIGKILL)
                    proc.wait()
        if not output or not isinstance(output[0], list) or len(output[0]) != 6:
            raise ValueError('decode')
        return output[0]


def run(graph, user_id):
    # The operation is deliberately capped so a slow CDN cannot exhaust the daily workflow.
    queue = service({'op': 'queue'})
    deadline = time.monotonic() + BUDGET
    if queue['paused']:
        print('Editorial capture · paused by owner')
        return
    known = set(queue['known'])
    print(f"Editorial capture · authorized queue ready · known={len(known)}", flush=True)
    status, rows, available, skipped = 'ok', [], 0, 0
    try:
        # Owner token and an exact account check. No inference from tags, usernames in captions or coauthors.
        account = graph(user_id, {'fields': 'username'})
        if str(account.get('username', '')).lower() != 'eldivis':
            status = 'denied'
        else:
            posts = graph(user_id + '/media', {'fields': 'id,username,media_type,media_product_type,permalink,media_url', 'limit': 80})
            print(f"Editorial capture · owner media returned={len(posts.get('data', []))}", flush=True)
            candidates = {}
            for row in posts.get('data', []):
                key = media_key(row)
                if key:
                    candidates[key] = row.get('media_url') or ''
            available = len(candidates)
            if not candidates:
                status = 'empty'
            # Catch up on completed months as well as today's newest clips.
            fresh = [(k, v) for k, v in candidates.items() if k not in known]
            if len(fresh) > 4:
                fresh = fresh[:2] + fresh[2:][::-1]
            for key, url in fresh[:10]:
                if time.monotonic() >= deadline - 3:
                    break
                try:
                    stage = 'download'
                    media = fetch_video(url, deadline)
                    try:
                        stage = 'decode'
                        result = measure(media, min(deadline, time.monotonic() + 28))
                        rows.append([key, *result])
                    finally:
                        del media
                except Exception as error:
                    reason = str(error) if isinstance(error, ValueError) and str(error) in ('video','host','type','size','size or time','decode') else type(error).__name__
                    print(f"Editorial capture · {stage} · {reason}", flush=True)
                    skipped += 1
            if skipped or len(fresh) > len(rows):
                status = 'partial'
            if not shutil.which('google-chrome'):
                status = 'decoder'
    except Exception as error:
        status = 'denied' if getattr(error, 'code', None) in {190, 200, 36104, 102} else 'unavailable'
        code = getattr(error, 'code', None)
        print(f"Editorial capture · Graph · {type(error).__name__} · {code if isinstance(code,int) else '-'}", flush=True)
    print(f"Editorial capture · processing={status} · eligible={available} · prepared={len(rows)}", flush=True)
    saved = service({'op': 'save', 'status': status, 'revision': queue['revision'], 'rows': rows})
    print(f"Editorial capture · {status} · eligible={available} · new={len(rows)} · skipped={skipped} · stored={saved['total']}")
