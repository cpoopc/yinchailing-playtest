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
    if 'class="pick-opt pick-opt-with-img' not in result.stdout:
        raise RuntimeError(f"Game did not initialize the captain picker.\n{result.stderr}")
    print("Game initialized in Chrome from a subdirectory URL.")


if __name__ == "__main__":
    main()
