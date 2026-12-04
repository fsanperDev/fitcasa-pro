"""Tiny static server that behaves like GitHub Pages for the e2e test: serves
frontend/dist under /<repo>/ and answers unknown paths with 404.html (status 404).

    python e2e/pages_server.py --dir frontend/dist --base /fitcasa/ --port 4180
"""
import argparse
import functools
import http.server
import os


class PagesHandler(http.server.SimpleHTTPRequestHandler):
    base = "/"

    def translate_path(self, path):
        path = path.split("?", 1)[0]
        if path.startswith(self.base):
            path = "/" + path[len(self.base):]
        elif path + "/" == self.base:
            path = "/"
        return super().translate_path(path)

    def send_head(self):
        fs_path = self.translate_path(self.path)
        if os.path.isdir(fs_path):
            fs_path = os.path.join(fs_path, "index.html")
        if not os.path.exists(fs_path):
            with open(os.path.join(self.directory, "404.html"), "rb") as f:
                body = f.read()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return None
        return super().send_head()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True)
    ap.add_argument("--base", default="/")
    ap.add_argument("--port", type=int, default=4180)
    a = ap.parse_args()
    PagesHandler.base = a.base
    handler = functools.partial(PagesHandler, directory=os.path.abspath(a.dir))
    http.server.ThreadingHTTPServer(("127.0.0.1", a.port), handler).serve_forever()
