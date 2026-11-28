"""Targeted 6E.3.C Chromium checks and captures; no HA process."""
import argparse
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright


URL = Path(__file__).with_name("index.html").resolve().as_uri()
GEAR = '[data-action="carousel-settings"]'
HOME = '[data-action="home"]'
MODES = '[data-k="transMode"]'
PAGES = ["filters", "appearance", "header", "info", "metadata", "below", "styles", "network"]
FR = [
    "Lectures et filtres", "Apparence", "En-tête", "Lecteur et progression",
    "Titres et métadonnées", "Détails du flux", "Styles des badges", "Réseau",
]
EN = [
    "Streams and filters", "Appearance", "Header", "Viewer and progress",
    "Titles and metadata", "Stream details", "Badge styles", "Network",
]


def shot(page, output, name):
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), name
    page.evaluate("scrollTo(0,0)")
    with Image.open(BytesIO(page.screenshot(full_page=True, animations="disabled"))) as image:
        image.save(output / f"{name}.webp", quality=90)


def menu(page, labels):
    buttons = page.locator(".menu [data-page]")
    assert buttons.evaluate_all("nodes => nodes.map(n => n.dataset.page)") == PAGES
    assert [text.removesuffix(" ›") for text in buttons.locator("strong").all_text_contents()] == labels


def focused(locator):
    assert locator.evaluate("el => document.activeElement === el")


def run(browser, output):
    page = browser.new_page(viewport={"width": 1130, "height": 920})
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    loc = page.locator
    page.goto(URL)

    def choose_ui(key, value):
        loc(f'[data-ui="{key}"]').select_option(value)

    def style_page():
        loc('[data-page="styles"]').click()

    def mode_values():
        return loc(MODES).evaluate_all("els => els.map(el=>el.value)")

    def episode_badges():
        return loc('#preview [data-media-type="episode"] .footer')

    title = loc("#page-title")
    listing = loc('[data-k="mode"][value="list"]')
    carousel = loc('[data-k="mode"][value="carousel"]')
    gear = loc(GEAR)
    menu(page, FR)
    assert loc("#editor .block").first.locator("fieldset").first.locator("legend").inner_text() == "Disposition de la carte"
    assert listing.is_checked() and gear.get_attribute("aria-disabled") == "true"
    assert "Sélectionnez Carrousel" in loc("#carousel-unavailable").inner_text()
    assert gear.get_attribute("aria-describedby") == "carousel-unavailable"
    assert not gear.evaluate("el => !!el.closest('label')")
    gear.press("Enter")
    assert title.inner_text() == "Configurer la carte" and listing.is_checked()
    assert loc(".layout-tile").nth(0).bounding_box()["height"] == loc(".layout-tile").nth(1).bounding_box()["height"]
    assert loc(".menu").evaluate("el => getComputedStyle(el).gridTemplateColumns.split(' ').length") == 2
    shot(page, output, "01-accueil-liste")

    listing.press("ArrowRight")
    assert carousel.is_checked() and gear.get_attribute("aria-disabled") is None
    focused(carousel)
    carousel.press("Tab")
    focused(gear)
    shot(page, output, "02-accueil-carrousel")
    gear.press("Space")
    assert title.inner_text() == "Configuration du carrousel"
    focused(title)
    loc('[data-k="auto"]').check()
    loc('[data-k="interval"]').fill("48")
    loc('[data-k="interval"]').press("Tab")
    loc('[data-k="hover"]').check()
    loc('[data-k="transition"]').select_option("fade")
    assert loc("#editor [data-k]").count() == 8
    shot(page, output, "03-configuration-carrousel")
    loc(HOME).click()
    focused(gear)
    listing.check()
    assert gear.get_attribute("aria-disabled") == "true"
    carousel.check()
    gear.click()
    assert loc('[data-k="interval"]').input_value() == "48"
    assert loc('[data-k="hover"]').is_checked()
    assert loc('[data-k="transition"]').input_value() == "fade"
    loc(HOME).click()
    listing.check()

    choose_ui("kind", "single")
    menu(page, FR)
    assert loc(f'[data-k="mode"],{GEAR},[data-page="carousel"]').count() == 0
    loc('[data-k="selection"]').select_option("account")
    loc('[data-k="account"]').select_option("jellyfin:Noa")
    shot(page, output, "04-accueil-individuelle")
    style_page()
    assert loc(f'{MODES}[value="source_to_destination"]').is_checked()
    choose_ui("kind", "group")

    style_page()
    assert mode_values() == ["destination", "source_to_destination"]
    assert loc(f"{MODES}:checked").input_value() == "source_to_destination"
    assert loc("[data-trans-unchanged]").count() == 0
    compare = " ".join(episode_badges().inner_text().split())
    assert "4K → 1080p" in compare and "ATMOS → AAC" in compare
    assert episode_badges().locator('[aria-label*="HDR10+"]').get_attribute("aria-label").endswith("(source)")
    shot(page, output, "05-transcodage-nouvelle")
    loc(f'{MODES}[value="destination"]').check()
    assert "1080p" in episode_badges().inner_text() and "AAC" in episode_badges().inner_text()
    assert all(text not in episode_badges().inner_text() for text in ("4K", "ATMOS", "HDR10+"))
    choose_ui("profile", "legacy")
    original = episode_badges().locator('[data-footer-item="quality"]').inner_text()
    original_music = loc('#preview [data-media-type="track"] .footer').inner_text()
    assert loc(f"{MODES}:checked").count() == 0
    assert loc("[data-trans-unchanged]").is_visible()
    assert original == "4K" and episode_badges().locator(".technical-block").count() == 0
    shot(page, output, "06-transcodage-historique")

    loc(HOME).click()
    loc('[data-page="appearance"]').click()
    loc('[data-k="fontSize"]').fill("15")
    loc('[data-k="fontSize"]').press("Tab")
    loc(HOME).click()
    for key, label in zip(("info", "below"), FR[3:6:2]):
        loc(f'[data-page="{key}"]').click()
        assert title.inner_text() == label
        loc(HOME).click()
    style_page()
    assert loc(f"{MODES}:checked").count() == 0
    assert episode_badges().locator('[data-footer-item="quality"]').inner_text() == original
    loc('[data-action="theme"]').click()
    loc('[data-action="lang"]').click()
    assert loc(f"{MODES}:checked").count() == 0
    assert episode_badges().locator('[data-footer-item="quality"]').inner_text() == original
    assert loc('#preview [data-media-type="track"] .footer').inner_text().replace("44.1", "44,1") == original_music
    assert loc(MODES).evaluate_all("els => els.map(el => el.getAttribute('aria-label'))") == [
        "Destination only", "Source → destination"
    ]
    loc(f'{MODES}[value="source_to_destination"]').press("Space")
    assert loc(f"{MODES}:checked").input_value() == "source_to_destination"
    assert loc("[data-trans-unchanged]").count() == 0
    assert "1080p" in episode_badges().inner_text()
    loc(HOME).click()
    menu(page, EN)
    for key, label in zip(("info", "below"), EN[3:6:2]):
        loc(f'[data-page="{key}"]').click()
        assert title.inner_text() == label
        loc(HOME).click()

    for width in (320, 390, 768, 1130):
        page.set_viewport_size({"width": width, "height": 844})
        for view in ("home", "styles"):
            if view == "styles":
                style_page()
            assert page.evaluate("""() => document.documentElement.scrollWidth === innerWidth &&
                [...document.querySelectorAll('#editor,.menu,.layout-choices,.layout-tile,.transcode-options')]
                  .every(el => el.scrollWidth <= el.clientWidth + 1)"""), (width, view)
            if view == "styles":
                loc(HOME).click()
    assert not errors, errors
    assert requests and all(url.startswith(URL.rsplit("/", 1)[0] + "/") for url in requests), requests

    touch = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    touch.goto(URL)
    touch.locator(GEAR).tap(force=True)
    assert touch.locator('[data-k="mode"][value="list"]').is_checked()
    touch.locator('label:has([data-k="mode"][value="carousel"])').tap()
    assert touch.locator(GEAR).bounding_box()["width"] >= 44
    touch.locator(GEAR).tap()
    assert touch.locator("#page-title").inner_text() == "Configuration du carrousel"
    touch.locator(HOME).tap()
    focused(touch.locator(GEAR))
    touch.locator('[data-action="theme"]').tap()
    touch.locator('[data-action="lang"]').tap()
    menu(touch, EN)
    shot(touch, output, "07-accueil-telephone")
    print("OK: 7 captures, layout/gear, focus, eight categories, explicit transcoding modes, FR/EN and responsive checks.")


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
