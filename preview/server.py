import http.server
import os
import socketserver

PORT = 5502
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class PreviewHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        clean = path.split("?")[0].split("#")[0]
        if clean in ("/", "/index.html"):
            return os.path.join(ROOT_DIR, "preview", "index.html")
        if clean.startswith("/brand/") or clean.startswith("/assets/"):
            return os.path.join(ROOT_DIR, "public", clean.lstrip("/"))
        if clean == "/data/portfolio-data.json":
            return os.path.join(ROOT_DIR, "src", "data", "portfolio-data.json")
        return os.path.join(ROOT_DIR, "preview", clean.lstrip("/"))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        super().end_headers()


if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", PORT), PreviewHandler) as httpd:
        print(f"JABZEN AI Preview running at http://localhost:{PORT}")
        httpd.serve_forever()
