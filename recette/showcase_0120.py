"""Public v0.1.20 captures: real module, fictional media, intercepted origin."""
import hashlib
from io import BytesIO

from PIL import Image
from playwright.sync_api import sync_playwright
from music_showcase import ROOT, MODULE, fixtures, open_view


out = ROOT / "docs/images/showcase"
bundle = (ROOT / MODULE).read_bytes()
assert bundle.startswith(b"/* Tracearr HA Lovelace cards 0.1.20 - ")
print("Module SHA-256:", hashlib.sha256(bundle).hexdigest())
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--disable-background-networking"]) as browser:
        images = fixtures(browser)
        for view, name in (("mixte", "overview-cinema"), ("transcodage", "individual-dark"),
                           ("carousel", "carousel"), ("styles", "badge-styles")):
            page, errors, _ = open_view(browser, view, images, width=820, args="&release")
            page.wait_for_function("""() => [...document.querySelectorAll('tracearr-stream-card,tracearr-streams-card')]
                 .every(c=>[...c.shadowRoot.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0))""")
            assert page.locator(".tech-conversion").count() >= 1
            assert page.locator(".music-cover").first.evaluate(
                "e=>Math.abs(e.getBoundingClientRect().width-e.getBoundingClientRect().height)<1")
            assert not errors, errors
            raw = page.locator("#capture").screenshot(animations="disabled", scale="css")
            path = out / f"{name}-0120.webp"
            Image.open(BytesIO(raw)).convert("RGB").save(path, quality=93, method=6)
            with Image.open(path) as image:
                assert not image.getexif() and not any(k in image.info for k in ("exif", "xmp"))
                print(path.name, image.size, path.stat().st_size)
            page.close()
