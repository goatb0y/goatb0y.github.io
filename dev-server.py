import os
import subprocess
import time


def run_dev():
    print("--- Starting Dev Environment ---")

    current_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(current_dir)

    # 1. Watcher (Nodemon) — rebuilds data.js, bundle.css, and static routes
    watcher_cmd = (
        'npx nodemon --watch content --watch assets/css '
        '--ignore assets/css/bundle.css -e md,css --exec "python build.py"'
    )

    # 2. Server (BrowserSync)
    server_cmd = (
        'npx browser-sync start --server --files "**/*.{html,css,js}" '
        '--ignore "assets/css/bundle.css" --no-notify'
    )

    processes = []
    try:
        p_watch = subprocess.Popen(watcher_cmd, shell=True)
        processes.append(p_watch)
        print("Started watcher (nodemon)")

        p_serve = subprocess.Popen(server_cmd, shell=True)
        processes.append(p_serve)
        print("Started server (browser-sync)")

        while True:
            time.sleep(1)
            if p_watch.poll() is not None:
                print("Watcher stopped.")
                break
            if p_serve.poll() is not None:
                print("Server stopped.")
                break

    except KeyboardInterrupt:
        print("\nStopping dev server...")
    finally:
        for p in processes:
            p.terminate()
            try:
                p.wait(timeout=2)
            except Exception:
                p.kill()


if __name__ == "__main__":
    run_dev()
