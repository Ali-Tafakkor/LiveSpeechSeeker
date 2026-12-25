"""Static-only localhost server. No inference API, upload, cookies, or request logs."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import shutil
import sys
import webbrowser
from urllib.request import urlopen

WEB = Path(__file__).resolve().parent / 'web'
PORT = 8765
URL = f'http://127.0.0.1:{PORT}/'
TYPES = {'.mjs':'text/javascript', '.js':'text/javascript', '.html':'text/html; charset=utf-8',
         '.json':'application/json', '.css':'text/css', '.png':'image/png', '.ttf':'font/ttf',
         '.wasm':'application/wasm','.gz':'application/octet-stream','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'}
PUBLIC = {'index.html','style.css','app.mjs','search.mjs','speech.mjs','helper.js','recognizer.mjs','capture.js','dusk.png','NOTICE.txt',
          'assets/hafs.json','assets/Vazirmatn.ttf','assets/AmiriQuran.ttf','assets/tinyasr.wasm','assets/tinyasr-mt.wasm',
          'assets/ar.tzf.gz','assets/en-fa.tzf.gz','assets/fa.tzf.gz','assets/vad.gz','assets/OFL-Amiri.txt',
          'assets/OFL-Vazirmatn.txt','assets/TinyASR-LICENSE.txt','assets/Hafs-README.md'}

class Static(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_HEAD(self):
        self.do_GET(head=True)

    def do_GET(self, head=False):
        if self.headers.get('Host') not in (f'127.0.0.1:{PORT}', f'localhost:{PORT}'):
            return self.send_error(403)
        name = urlsplit(self.path).path.removeprefix('/') or 'index.html'
        path = WEB / name
        if name not in PUBLIC or not path.is_file() or not path.resolve().is_relative_to(WEB):
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', TYPES[path.suffix])
        self.send_header('Content-Length', str(path.stat().st_size))
        self.send_header('Cross-Origin-Opener-Policy','same-origin')
        self.send_header('Cross-Origin-Embedder-Policy','require-corp')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Permissions-Policy','microphone=(self),camera=(),geolocation=()')
        self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
        self.send_header('Cache-Control','private, max-age=3600' if name.startswith('assets/') else 'no-store')
        self.end_headers()
        if not head:
            try:
                with path.open('rb') as source:
                    shutil.copyfileobj(source,self.wfile)
            except (ConnectionAbortedError, BrokenPipeError, ConnectionResetError):
                pass

if __name__ == '__main__':
    launch = '--open' in sys.argv
    try:
        httpd = ThreadingHTTPServer(('127.0.0.1', PORT), Static)
    except OSError:
        if launch and b'LiveSpeechSeeker' in urlopen(URL,timeout=2).read(1024):
            webbrowser.open(URL)
            sys.exit()
        raise
    print(f"LiveSpeechSeeker  {URL}   (Ctrl+C to stop)", flush=True)
    if launch:
        webbrowser.open(URL)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
