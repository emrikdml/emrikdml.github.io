"""Renders the product images into ../img. Run it after changing models.js or the colours in data.js.

    pip install playwright pillow numpy && playwright install chromium
    python tools/bake.py            all products
    python tools/bake.py puff mug   only these
"""
import base64, functools, http.server, io, pathlib, sys, threading
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def clean(img):
    """Drops the faint haze far from the product, so the image has no visible edge on a flat colour."""
    a = np.array(img.convert("RGBA"))
    n = a.shape[0]
    alpha = np.clip((a[..., 3].astype("f4") - 20) * 255 / 235, 0, 255)
    d = np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n * 0.1)
    fade = np.clip(d, 0, 1)
    edge = fade[:, None] * fade[None, :]
    a[..., 3] = np.where(alpha > 200, alpha, alpha * edge)
    return Image.fromarray(a)


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page()
    page.on("console", lambda m: print("browser:", m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: print("error:", e))
    page.goto(base + "/tools/bake.html")
    page.wait_for_function("window.ready", timeout=60000)
    todo = page.evaluate("import('../data.js').then(d => d.PRODUCTS.map(p => [p.id, p.colours]))")
    (ROOT / "img").mkdir(exist_ok=True)
    for pid, colours in todo:
        if len(sys.argv) > 1 and pid not in sys.argv[1:]:
            continue
        for c in colours:
            url = page.evaluate("([a, b]) => bake(a, b)", [pid, c])
            img = Image.open(io.BytesIO(base64.b64decode(url.split(",")[1])))
            clean(img).save(ROOT / "img" / f"{pid}-{c}.webp", quality=88, alpha_quality=90, method=5)
            print(pid, c, flush=True)
    browser.close()
