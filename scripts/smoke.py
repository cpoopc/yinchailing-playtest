from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread


def main():
    root = Path(__file__).resolve().parent.parent
    failed_requests = []

    class SiteHandler(SimpleHTTPRequestHandler):
        def do_GET(self):
            if self.path != "/site/":
                super().do_GET()
                return

            index = (root / "site" / "index.html").read_text(encoding="utf-8")
            probe = """
            <script type="module">
                const home = document.querySelector("#home-overlay");
                const start = home?.querySelector('[data-action="startBattle"][data-id="ch1"]');
                const gate = home?.querySelector('.meta-landmark[data-action="tab"][data-id="battle"]');
                if (!start || home.hidden || !gate) throw new Error("Town controls failed to load");
                gate.click();
                if (!home.querySelector('#meta-drawer [data-action="selectChapter"][data-id="ch2"]')) {
                    throw new Error("The Chapter 2 selector failed to load");
                }
                document.documentElement.setAttribute("data-playtest-smoke", "passed");
            </script>
            """
            page = index.replace("</body>", probe + "</body>", 1).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.end_headers()
            self.wfile.write(page)

        def log_request(self, code="-", size="-"):
            if self.path.startswith("/site/") and code != 200:
                failed_requests.append((self.path, code))

        def log_message(self, format, *args):
            pass

    handler = partial(SiteHandler, directory=root)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with TemporaryDirectory() as profile:
                result = subprocess.run(
                    [
                        sys.argv[1],
                        f"--user-data-dir={profile}",
                        "--headless",
                        "--disable-gpu",
                        "--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/site/",
                    ],
                    capture_output=True,
                    text=True,
                    timeout=30,
                    check=True,
                )
        finally:
            server.shutdown()
            thread.join()
    if failed_requests:
        raise RuntimeError(f"Game resources failed to load: {failed_requests}")
    if 'data-playtest-smoke="passed"' not in result.stdout:
        raise RuntimeError(f"The town map or chapter controls failed to initialize.\n{result.stderr}")
    print("The town map opened its chapter drawer in Chrome from a subdirectory URL.")


if __name__ == "__main__":
    main()
