"""Chromium-only prototype checks and captures. No Home Assistant process."""
import argparse
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent


def run(browser, output):
    page = browser.new_page(viewport={"width": 1130, "height": 920})
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))

    def shot(name):
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), name
        Image.open(BytesIO(page.screenshot(full_page=True, animations="disabled"))).save(
            output / f"{name}.webp", quality=90
        )

    def loc(selector):
        return page.locator(selector)

    def visit(name):
        loc(f'[data-page="{name}"]').click()
        assert loc("#page-title").evaluate("x => x === document.activeElement")

    def home(previous):
        loc('[data-action="home"]').click()
        assert loc(f'[data-page="{previous}"]').evaluate("x => x === document.activeElement")

    def choose(key, value):
        loc(f'[data-k="{key}"]').select_option(value)

    def enter(selector, text):
        loc(selector).fill(text)
        loc(selector).press("Tab")

    page.goto((ROOT / "index.html").as_uri())
    assert loc("#preview .panel").count() == 3
    shot("01-accueil-groupe")
    loc('[data-ui="kind"]').select_option("single")
    choose("selection", "account")
    choose("account", "jellyfin:Noa")
    choose("selection", "stream")
    assert loc('[data-k="account"]').count() == 0
    choose("session", "atlas")
    loc('[data-media=track]').uncheck()
    assert loc("#preview .panel").count() == 0
    loc('[data-media=track]').check()
    choose("selection", "account")
    assert loc('[data-k="account"]').input_value() == "jellyfin:Noa"
    assert loc("#preview .panel").count() == 1
    shot("02-accueil-individuelle")
    loc('[data-ui="kind"]').select_option("group")

    visit("filters")
    choose("filterServer", "jellyfin")
    assert loc("#preview .panel").count() == 1
    choose("filterServer", "")
    home("filters")

    visit("appearance")
    assert loc('[data-k="blur"]').count() == 0
    choose("surface", "blur")
    enter('[data-k="blur"]', "18")
    choose("surface", "transparent")
    assert loc('[data-k="blur"]').count() == 0
    choose("surface", "blur")
    assert loc('[data-k="blur"]').input_value() == "18"
    shot("03-apparence")
    choose("surface", "soft")
    home("appearance")

    visit("header")
    loc('[data-row-check="header"][data-id="paused"]').check()
    loc('[data-action="edit:streams"]').click()
    loc('[data-badge="normalMode"]').select_option("custom")
    enter('[data-badge="normal"][data-hex]', "#087989")
    loc('[data-badge="zeroMode"]').select_option("custom")
    enter('[data-badge="zero"][data-hex]', "#ab6cc4")
    assert loc("[data-color-example]").inner_html().count("#ab6cc4") == 3
    shot("04-en-tete-et-couleurs")
    loc('[data-k="positive"]').check()
    assert loc("[data-color-example] .legacy-pill").count() == 1
    loc('[data-k="positive"]').uncheck()
    loc('[data-action="add-entity"]').click()
    loc('[data-badge="entity"]').select_option("counter.requests")
    assert "Seerr" in loc("#preview").inner_text()
    loc('[data-action^="remove:entity:"]').click()
    assert "Seerr" not in loc("#preview").inner_text()
    home("header")

    visit("styles")
    loc('[data-k="harmonized"]').check()
    loc('[data-action="style:premium"]').click()
    assert loc("#preview .premium").count() >= 5
    choose("styleMode", "independent")
    loc('[data-ui="styleTarget"]').select_option("header")
    loc('[data-action="style:minimal"]').click()
    assert loc("#preview .live-heading .minimal").count() >= 1
    choose("styleMode", "common")
    loc('[data-action="style:technical"]').click()
    choose("transMode", "source_to_destination")
    choose("transMode", "")
    assert loc('[data-k="transMode"]').input_value() == ""
    shot("05-styles-harmonises")
    home("styles")

    visit("info")
    assert loc('[data-list="footer"]').count() == 4
    loc('[data-k="progress"]').uncheck()
    assert loc('[data-k="remaining"]').count() == 0
    loc('[data-k="progress"]').check()
    home("info")

    visit("video")
    loc('[data-row-check="movies"][data-id="year"]').uncheck()
    loc('[data-action="move:movies:1:-1"]').press("Enter")
    assert loc('[data-list="movies"]').first.get_attribute("data-id") == "year"
    assert not loc('[data-row-check="movies"][data-id="year"]').is_checked()
    assert "position 1" in loc("#announce").inner_text()
    loc('[data-list="movies"]').first.locator(".grip").drag_to(loc('[data-list="movies"]').last)
    assert loc('[data-list="movies"]').last.get_attribute("data-id") == "year"
    loc('[data-row-check="movies"][data-id="year"]').check()
    shot("06-films-series")
    home("video")

    loc('[data-media=track]').uncheck()
    visit("music")
    assert "exclu" in loc("#editor").inner_text()
    loc('[data-row-check="audio"][data-id="container"]').check()
    home("music")
    loc('[data-media=track]').check()
    loc('[data-ui="scenario"]').select_option("track")
    visit("music")
    assert loc('#preview [aria-label^="Vidéo"]').count() == 0
    assert loc('#preview [aria-label$="FLAC"]').count() == 2
    shot("07-musique-flac")
    home("music")
    loc('[data-ui="scenario"]').select_option("mixed")

    assert loc('[data-page="carousel"]').count() == 0
    choose("mode", "carousel")
    visit("carousel")
    assert loc('[data-k="interval"]').count() == 0
    loc('[data-k="auto"]').check()
    assert loc('[data-k="interval"]').count() == 1
    loc('[data-action="next"]').click()
    assert "The Lantern" in loc("#preview").inner_text()
    choose("transition", "none")
    assert loc('[data-k="duration"]').count() == 0
    choose("transition", "slide")
    shot("08-carrousel")
    loc('[data-k="auto"]').uncheck()
    home("carousel")

    visit("advanced")
    loc('[data-k="bitrate"]').check()
    choose("scope", "local")
    enter('[data-k="locations"]', "plex:Camille=remote")
    choose("scope", "both")
    assert loc('[data-k="locations"]').count() == 0
    choose("scope", "local")
    assert loc('[data-k="locations"]').input_value() == "plex:Camille=remote"
    shot("09-reseau-avance")
    home("advanced")

    loc('[data-action="theme"]').click()
    loc('[data-action="lang"]').click()
    visit("styles")
    shot("10-styles-sombre-en")
    home("styles")
    shot("11-accueil-sombre-en")
    for width in (320, 390, 768, 900, 1130):
        page.set_viewport_size({"width": width, "height": 844})
        for name in ("filters", "appearance", "header", "info", "video", "music", "styles", "carousel", "advanced"):
            visit(name)
            assert page.evaluate("""() => document.documentElement.scrollWidth === innerWidth &&
              [...document.querySelectorAll('#editor,.row,.styles,.menu')].every(e => e.scrollWidth <= e.clientWidth + 1)"""), (width, name)
            home(name)
    page.set_viewport_size({"width": 390, "height": 844})
    shot("12-telephone-accueil")
    visit("header")
    loc('[data-action="edit:streams"]').click()
    shot("13-telephone-badge")
    assert not errors, errors
    assert requests and all(url.startswith(ROOT.as_uri() + "/") for url in requests), requests
    touch = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    touch.goto((ROOT / "index.html").as_uri())
    touch.locator('[data-page="music"]').tap()
    touch.locator('[data-action="move:music:1:-1"]').tap()
    assert touch.locator('[data-list="music"]').first.get_attribute("data-id") == "artist"
    touch.locator('[data-action="home"]').tap()
    assert touch.locator('[data-page="music"]').is_visible()
    print("OK: all pages, conditionals, ordering by keyboard, drag and touch buttons, styles, badges, five widths; no non-local requests.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=args.chromium)
        try:
            print(chromium.version)
            run(chromium, args.output)
        finally:
            chromium.close()
