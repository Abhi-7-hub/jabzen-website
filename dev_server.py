import http.server
import socketserver
import os
import json
import subprocess
import sys

PORT = 5502

class CleanURLHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # Strip query parameters and fragment
        path_clean = path.split('?')[0].split('#')[0]
        
        # Route main blog feed directly to blog.html (avoiding resolving to the blog/ directory)
        if path_clean in ("/blog", "/blog/"):
            return os.path.join(os.getcwd(), "blog.html")
            
        # Rewrite clean nested routes for writing/editing
        if path_clean in ("/blog/write", "/write") or path_clean.startswith("/blog/edit/") or path_clean.startswith("/edit/"):
            return os.path.join(os.getcwd(), "write.html")
            
        translated = super().translate_path(path_clean)
        
        # If path points to a file/directory that doesn't exist, check if adding .html exists
        if not os.path.exists(translated) and os.path.exists(translated + ".html"):
            return translated + ".html"
            
        return translated

    def do_GET(self):
        # Intercept /api/rebuild
        path_clean = self.path.split('?')[0].split('#')[0]
        if path_clean == "/api/rebuild":
            self.handle_rebuild()
            return
            
        super().do_GET()

    def handle_rebuild(self):
        try:
            # Run generator script
            result = subprocess.run(
                [sys.executable, "generate_blogs.py"],
                capture_output=True,
                text=True,
                cwd=os.getcwd()
            )
            
            if result.returncode == 0:
                response = {
                    "status": "success",
                    "message": "Blog pages rebuilt successfully",
                    "stdout": result.stdout
                }
                status_code = 200
            else:
                response = {
                    "status": "error",
                    "message": "Failed to rebuild blog pages",
                    "stderr": result.stderr,
                    "stdout": result.stdout
                }
                status_code = 500
        except Exception as e:
            response = {
                "status": "error",
                "message": f"Exception during rebuild: {str(e)}"
            }
            status_code = 500
            
        response_bytes = json.dumps(response).encode('utf-8')
        
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        self.send_header('Content-Length', str(len(response_bytes)))
        self.end_headers()
        self.wfile.write(response_bytes)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", PORT), CleanURLHandler) as httpd:
        print(f"Dev server running at http://localhost:{PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("Server stopped.")

