"""Targeted 6E.3.B Chromium checks; file:// and a standalone stable reference."""
import argparse
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent
STABLE = ROOT.parents[2] / "custom_components/tracearr_ha/frontend/tracearr-card.js"
URL = (ROOT / "index.html").as_uri()

# Independent selectors for the two renderers; compare geometry and reading
# order, not pixel identity between a prototype and the distributed card.
PANEL_MEASURE = """(panel, stable) => {
  const find = names => panel.querySelector(names);
  const box = x => x.getBoundingClientRect();
  const p = box(panel), f = find('.media-flags'), b = box(f);
  const parts = [find(stable ? '.user' : '.who'), find(stable ? '.title' : '.media-title'),
    ...panel.querySelectorAll(stable ? '.subtitle' : '.media-sub'), find('.progress'), find('.times'),
    find(stable ? '.meta' : '.footer')].filter(Boolean);
  const avatar = find('.avatar'), poster = find('.poster-wrap');
  const css = getComputedStyle(f);
  return {top: css.top, right: css.right, position: css.position,
    close: b.y-p.y <= 14 && p.right-b.right <= 14, flags: f.children.length,
    subtitles: panel.querySelectorAll(stable ? '.subtitle' : '.media-sub').length,
    iconOnly: !f.textContent.trim() && [...f.children].every(i =>
      i.querySelector('svg') && i.getAttribute('title') && i.getAttribute('aria-label')),
    directChild: f.parentElement===panel,
    order: parts.length >= 5 && parts.every((node,i) => !i || box(node).top >= box(parts[i-1]).bottom-1),
    identity: !!avatar?.closest(stable ? '.user' : '.who') && box(poster).left < box(avatar).left,
    square: Math.abs(box(poster).width-box(poster).height) < 1};
}"""


def compare_stable(browser, loc):
    stable = browser.new_page(viewport={"width": 1000, "height": 840})
    stable.set_content('<main style="width:455px"></main>')
    stable.add_script_tag(path=STABLE)
    stable.evaluate("""() => {
      const card = document.createElement("tracearr-streams-card");
      card.style.height = "auto";
      card.setConfig({type:"custom:tracearr-streams-card"});
      const base = {server_id:"sample", server_name:"Plex", server_type:"plex", username:"Camille",
        resolution:"4K", year:2025, state:"playing", progress_ms:120000, duration_ms:400000,
        video_decision:"directplay", audio_decision:"directplay", source_audio_codec:"flac",
        started_at:"2025-01-01T00:00:00Z"};
      card._payload={entries:[{id:"sample",streams:[
        {...base,id:"film",media_type:"movie",media_title:"The Quiet Orbit"},
        {...base,id:"track",media_type:"track",media_title:"Signal de minuit",artist_name:"Studio Sillage",album_name:"Atlas nocturne"}
      ]}]};
      document.querySelector("main").append(card);
      card.render();
    }""")
    for media, session, count in (("movie", "film", 2), ("track", "track", 1)):
        original = stable.locator(f'.stream[data-session="{session}"]').evaluate(PANEL_MEASURE, True)
        revised = loc(f'#preview .panel[data-media-type="{media}"]').evaluate(PANEL_MEASURE, False)
        for result in (original, revised):
            assert result == {"top": "12px", "right": "12px", "position": "absolute", "close": True,
                              "flags": count, "subtitles": 2 if media == "track" else 1,
                              "iconOnly": True, "directChild": True, "order": True,
                              "identity": True, "square": media == "track"}, (media, result)
    stable.close()


def run(browser, output):
    page = browser.new_page(viewport={"width": 1130, "height": 920})
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    loc = page.locator

    def shot(name):
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), name
        page.evaluate("scrollTo(0,0)")
        Image.open(BytesIO(page.screenshot(full_page=True, animations="disabled"))).save(
            output / f"{name}.webp", quality=90
        )

    def visit(name):
        loc(f'[data-page="{name}"]').click()
        assert loc("#page-title").evaluate("x => x === document.activeElement")

    def home(name):
        loc('[data-action="home"]').click()
        assert loc(f'[data-page="{name}"]').evaluate("x => x === document.activeElement")

    def choose(key, value):
        loc(f'[data-k="{key}"]').select_option(value)

    def ui(key, value):
        loc(f'[data-ui="{key}"]').select_option(value)

    def radio(key, value, group="ui"):
        loc(f'[data-{group}="{key}"][value="{value}"]').check()

    def enter(selector, text):
        loc(selector).fill(text)
        loc(selector).press("Tab")

    def check_row(key, item):
        return loc(f'[data-row-check="{key}"][data-id="{item}"]')

    def row_ids(key):
        return loc(f'.row[data-list="{key}"]').evaluate_all("els => els.map(e => e.dataset.id)")

    page.goto(URL)
    assert loc("#preview .media-flags .premium").count() == 5
    assert loc("#preview .live-heading .premium").count() == 1
    assert loc("#preview .technical-block .premium").count() > 0
    compare_stable(browser, loc)
    assert loc('[data-page="carousel"]').get_attribute("aria-disabled") == "true"
    loc('[data-page="carousel"]').press("Enter")
    assert loc('[data-k="mode"]').count() == 2
    shot("01-accueil-liste")
    visit("styles")
    shot("12-nouvelle-premium")
    ui("profile", "legacy")
    shot("13-carte-historique")
    loc('[data-action="style:premium"]').click()
    assert loc("#preview .technical-block .premium").count() > 0
    assert loc("#preview .live-heading .legacy-pill").count() == 1
    assert loc("#preview .media-flags .legacy-icon").count() == 5
    loc('[data-action="style:classic"]').click()
    ui("profile", "new")
    home("styles")

    ui("availability", "one")
    assert loc('[data-k="instance"]').count() == 0
    ui("availability", "both")
    choose("instance", "annex")
    visit("filters")
    choose("filterServer", "emby")
    choose("filterUser", "Noa")
    home("filters")
    ui("availability", "one")
    assert loc('[data-k="instance"]').input_value() == "annex"
    assert "indisponible" in loc('[data-k="instance"] option:checked').inner_text()
    visit("filters")
    assert loc('[data-k="filterServer"]').input_value() == "emby"
    assert "indisponible" in loc('[data-k="filterServer"] option:checked').inner_text()
    assert loc("#preview .panel").count() == 0
    choose("filterServer", "")
    assert loc('[data-k="filterUser"]').input_value() == "Noa"
    ui("availability", "both")
    choose("filterUser", "")
    home("filters")
    choose("instance", "auto")
    ui("availability", "both")

    loc('[data-k="mode"][value="list"]').focus()
    loc('[data-k="mode"][value="list"]').press("ArrowRight")
    assert loc('[data-k="mode"][value="carousel"]').is_checked()
    assert loc('[data-page="carousel"]').get_attribute("aria-disabled") is None
    shot("02-accueil-carrousel")
    visit("carousel")
    choose("transition", "fade")
    home("carousel")
    radio("mode", "list", "k")
    radio("mode", "carousel", "k")
    visit("carousel")
    assert loc('[data-k="transition"]').input_value() == "fade"
    home("carousel")
    radio("mode", "list", "k")

    ui("kind", "single")
    assert loc('[data-k="mode"],[data-page="carousel"]').count() == 0
    assert loc('[data-k="selection"] option').all_text_contents() == [
        "Choisir automatiquement une lecture", "Suivre un compte utilisateur",
        "Suivre un serveur multimédia", "Afficher une session précise",
    ]
    choose("selection", "account")
    choose("account", "jellyfin:Noa")
    shot("03-individuelle-compte")
    choose("instance", "annex")
    assert loc('[data-k="account"]').input_value() == "jellyfin:Noa"
    assert "indisponible" in loc('[data-k="account"] option:checked').inner_text()
    assert loc("#preview .panel").count() == 0
    choose("selection", "server")
    assert loc('[data-k="server"]').count() == 1 and loc('[data-k="account"]').count() == 0
    ui("kind", "group")

    visit("appearance")
    assert loc('[data-k="compact"]').count() == 0
    choose("surface", "blur")
    shot("04-apparence")
    choose("surface", "soft")
    ui("profile", "compact")
    assert loc("#preview .panel.compact").count() == 3
    enter('[data-k="fontSize"]', "15")
    assert loc("#preview .panel.compact").count() == 3
    ui("profile", "new")
    home("appearance")

    visit("header")
    assert loc("#editor .detail-button svg").count() == 9
    assert loc('[data-action="edit:streams"]').get_attribute("title") == "Personnaliser — Nombre de flux"
    shot("05-entete-engrenages")
    loc('[data-action="edit:streams"]').press("Enter")
    assert loc('[data-action="edit:streams"]').evaluate("x => x === document.activeElement")
    loc('[data-badge="normalMode"]').select_option("custom")
    enter('[data-badge="normal"][data-hex]', "#087989")
    loc('[data-badge="zeroMode"]').select_option("custom")
    enter('[data-badge="zero"][data-hex]', "#ab6cc4")
    assert loc("[data-color-example]").inner_html().count("#ab6cc4") == 3
    shot("06-entete-couleurs")
    loc('[data-k="positive"]').check()
    assert loc("[data-color-example] .badge").count() == 1
    loc('[data-k="positive"]').uncheck()
    loc('[data-action="add-entity"]').click()
    loc('[data-badge="entity"]').select_option("counter.requests")
    assert "Seerr" in loc("#preview").inner_text()
    loc('[data-action^="remove:entity:"]').click()
    home("header")

    visit("info")
    assert loc('[data-k="aliases"],[data-k="avatars"]').count() == 2
    assert loc('[data-list="footer"]').count() == 0
    home("info")

    visit("metadata")
    assert row_ids("movies") == ["title", "year"]
    check_row("movies", "year").uncheck()
    loc('[data-action="move:movies:1:-1"]').press("Enter")
    assert row_ids("movies") == ["year", "title"] and not check_row("movies", "year").is_checked()
    loc('[data-list="movies"]').first.locator(".grip").drag_to(loc('[data-list="movies"]').last)
    assert row_ids("movies") == ["title", "year"]
    radio("metadataType", "episode")
    assert not row_ids("movies") and row_ids("series")[0] == "series"
    assert loc('[data-k="episodeStyle"]').count() == 1
    shot("07-titres-metadonnees")
    radio("metadataType", "track")
    assert row_ids("music")[:4] == ["title", "artist", "album", "year"]
    assert not row_ids("audio") and not row_ids("series")
    home("metadata")

    visit("below")
    ui("profile", "legacy")
    assert loc("#preview .media-flags .legacy-icon").count() == 5
    assert loc("#preview .live-heading .legacy-pill").count() == 1
    assert loc('#preview .panel[data-media-type="movie"] .technical-block').count() == 0
    assert loc('#preview .panel[data-media-type="track"] .technical-block').count() == 1
    assert row_ids("footer") == ["health", "server", "device", "quality", "bitrate", "codecs"]
    assert not row_ids("video")
    check_row("footer", "quality").uncheck()
    check_row("footer", "bitrate").check()
    check_row("footer", "codecs").check()
    loc('[data-action="move:footer:5:-1"]').click()
    assert loc("[data-footer-preview]").inner_text().index("HEVC") < loc("[data-footer-preview]").inner_text().index("Mb/s")
    check_row("footer", "quality").check()
    shot("08-classique-historique")

    radio("footerType", "audio")
    assert len(row_ids("footer")) == 4 and check_row("audio", "bitrate").is_checked()
    check_row("audio", "bitrate").uncheck()
    radio("footerType", "video")
    assert not check_row("footer", "bitrate").is_checked()
    ui("profile", "new")
    assert len(row_ids("footer")) == 4 and row_ids("video")[-1] == "bitrate"
    check_row("video", "bitrate").check()
    loc('[data-action="move:footer:3:-1"]').click()
    assert loc("[data-footer-preview] > [data-footer-item]").evaluate_all(
        "els => els.map(e=>e.dataset.footerItem)"
    ) == ["health", "server", "technical", "device"]
    loc('[data-action="move:video:7:-1"]').click()
    shot("09-bloc-video-audio")
    radio("footerType", "audio")
    assert check_row("audio", "bitrate").is_checked() and row_ids("audio")[-1] == "bitrate"
    check_row("audio", "container").check()
    check_row("audio", "audio_bitrate").check()
    for i in range(6, 0, -1):
        loc(f'[data-action="move:audio:{i}:-1"]').click()
    assert row_ids("audio")[0] == "bitrate"
    assert loc('[data-footer-preview] .technical-block [aria-label]').first.get_attribute("aria-label") == "Débit du flux"
    assert loc('[data-footer-preview] [aria-label$="FLAC"]').count() == 2
    ui("scenario", "track")
    shot("10-debit-musical")
    ui("scenario", "mixed")
    home("below")

    visit("styles")
    assert loc('[data-k="iconText"]').count() == 0
    choose("layout", "separate")
    assert loc('#preview [data-media-type="track"] [data-tech-group]').first.get_attribute("data-tech-group") == "general"
    choose("layout", "compact")
    choose("transMode", "destination")
    choose("transMode", "")
    choose("styleMode", "independent")
    ui("styleTarget", "indicator")
    loc('[data-action="style:technical"]').click()
    assert loc("#preview .media-flags .technical").count() == 5
    assert not loc("#preview .media-flags").first.inner_text().strip()
    assert loc("#preview .live-heading .premium").count() == 1
    loc('[data-k="harmonized"]').uncheck()
    assert loc("#preview .media-flags .legacy-icon").count() == 5
    loc('[data-k="harmonized"]').check()
    choose("styleMode", "common")
    home("styles")

    visit("network")
    assert loc('[data-k="aliases"],[data-k="avatars"],[data-k="bitrate"]').count() == 0
    choose("scope", "local")
    enter('[data-k="locations"]', "plex:Camille=remote")
    choose("scope", "both")
    assert loc('[data-k="locations"]').count() == 0
    choose("scope", "local")
    assert loc('[data-k="locations"]').input_value() == "plex:Camille=remote"
    shot("11-reseau")
    home("network")

    loc('[data-action="theme"]').click()
    loc('[data-action="lang"]').click()
    for width in (320, 390, 768, 1130):
        page.set_viewport_size({"width": width, "height": 844})
        for name in ("filters", "appearance", "header", "info", "metadata", "below", "styles", "network"):
            visit(name)
            assert page.evaluate("""() => document.documentElement.scrollWidth === innerWidth &&
              [...document.querySelectorAll('#editor,.row,.styles,.menu,.choices,.panel')].every(e => e.scrollWidth <= e.clientWidth + 1)"""), (width, name)
            home(name)

    touch = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=1)
    touch.goto(URL)
    touch.locator('[data-action="theme"]').tap()
    touch.locator('[data-action="lang"]').tap()
    touch.locator('[data-k="mode"][value="carousel"]').tap()
    touch.locator('[data-page="carousel"]').tap()
    touch.locator('[data-action="home"]').tap()
    touch.locator('[data-page="header"]').tap()
    gear = touch.locator('[data-action="edit:streams"]')
    assert gear.bounding_box()["width"] >= 44 and gear.bounding_box()["height"] >= 44
    gear.tap()
    assert gear.get_attribute("aria-expanded") == "true"
    height = touch.locator("#editor").bounding_box()["height"]
    touch.evaluate("scrollTo(0,0)")
    Image.open(BytesIO(touch.screenshot(full_page=True))).save(output / "14-telephone.webp", quality=90)
    touch.locator('[data-action="home"]').tap()
    assert touch.locator('[data-page="header"]').is_visible()
    assert not errors, errors
    assert requests and all(url.startswith(ROOT.as_uri() + "/") for url in requests), requests
    print(f"Mobile header with open badge: {height:.0f} CSS px at 390 px.")
    print("OK: 14 captures; stable panel geometry; profile, selection, footer, bitrate, styles, focus and input checks.")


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
