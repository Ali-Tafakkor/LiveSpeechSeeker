"""Isolated integration checks for localhost and the complete asset allowlist."""
import http.client
import importlib.util
from pathlib import Path
import threading
import unittest

spec = importlib.util.spec_from_file_location("local_app", Path(__file__).resolve().parents[1] / "serve.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)


class LocalServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = app.ThreadingHTTPServer(('127.0.0.1', 0), app.Static)
        app.PORT = cls.server.server_port
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(2)

    def request(self, path, verb='GET', headers=None):
        conn = http.client.HTTPConnection('127.0.0.1', app.PORT, timeout=4)
        try:
            conn.request(verb, path, headers=headers or {})
            res = conn.getresponse()
            return res.status, res.headers, res.read()
        finally:
            conn.close()

    def test_available(self):
        status, headers, doc = self.request('/')
        self.assertEqual(status, 200)
        self.assertIn(b'LiveSpeechSeeker', doc)
        self.assertIn("connect-src 'self'", headers['Content-Security-Policy'])
        self.assertEqual(headers['Cross-Origin-Opener-Policy'], 'same-origin')
        self.assertEqual(headers['Cross-Origin-Embedder-Policy'], 'require-corp')
        for path in app.PUBLIC:
            status, headers, _ = self.request('/' + path, 'HEAD')
            self.assertEqual(status, 200, path)
            self.assertEqual(int(headers['Content-Length']), (app.WEB / path).stat().st_size)
            self.assertNotIn('Content-Encoding',headers)

    def test_no_upload_or_private_paths(self):
        for path in ['/../serve.py','/assets/../../.git/config','/server.py','/models','/.env','/api/live','/assets/']:
            self.assertEqual(self.request(path)[0],404)
        self.assertEqual(self.request('/','POST')[0],501)
        self.assertEqual(self.request('/',headers={'Host':'invalid.example'})[0],403)
