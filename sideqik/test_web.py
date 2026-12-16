"""Check both market launchers with artificial content and no network."""
from html.parser import HTMLParser
import base64
import gzip
import json
from pathlib import Path
import re
import subprocess
import tempfile
import unittest
from web import stage

ROOT = Path(__file__).resolve().parents[1]

class Frame(HTMLParser):
    def handle_starttag(self, tag, attrs):
        if tag == 'iframe':
            self.attrs = dict(attrs)

class StagingTest(unittest.TestCase):
    def test_isolation(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / 'markets').mkdir()
            switch = out / 'markets/switch.js'
            switch.write_bytes((ROOT / 'markets/switch.js').read_bytes())
            stage(out)
            subprocess.run(['node', '--check', str(switch)], check=True)
            self.assertEqual(len(list((out / 'sideqik').rglob('*.html'))), 2)
            for market in ['es', 'en']:
                self.assertIn(f'/sideqik/{market}/', switch.read_text())
                parser = Frame()
                parser.feed((out / 'sideqik' / market / 'index.html').read_text())
                self.assertNotIn('allow-same-origin', parser.attrs['sandbox'])
                self.assertNotIn('allow-forms', parser.attrs['sandbox'])
                self.assertIn('allow-downloads', parser.attrs['sandbox'])
                html = parser.attrs['srcdoc']
                self.assertIn(f'data-market="{market.upper()}"', html)
                self.assertIn("connect-src 'none'", html)
                self.assertNotRegex(html, r'<script[^>]+src=|\bfetch\(|XMLHttpRequest|sendBeacon|localStorage|indexedDB')
                payload, = re.findall(r'octet-stream">([^<]+)</script>', html)
                data = json.loads(gzip.decompress(base64.b64decode(payload)))
                self.assertEqual(data, {'months': {}, 'edits': {}, 'map': {
                    'video': {}, 'channels': {}, 'ig': [], 'titles': {}, 'ytStats': {}, 'igStats': {}}})
                subprocess.run(['node','--check'], input=html.split('<script>')[1].split('</script>')[0], text=True, check=True)
            with self.assertRaises(ValueError):
                stage(out)

if __name__ == '__main__':
    unittest.main()
