"""Serve the library locally and discover new MP3 files automatically."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import json
import threading
import webbrowser
from scripts.build_index import get_tracks, unpack_parts

ROOT = Path(__file__).resolve().parent
BUNDLED = ()


class LibraryHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        if urlsplit(self.path).path == "/tracks.json":
            data = json.dumps(get_tracks(BUNDLED), ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()


if __name__ == "__main__":
    BUNDLED = unpack_parts()
    server = ThreadingHTTPServer(("127.0.0.1", 8765), LibraryHandler)
    address = "http://127.0.0.1:8765/"
    print("Groove Library:", address)
    print("Stop with Ctrl+C.")
    threading.Timer(0.7, lambda: webbrowser.open(address)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
