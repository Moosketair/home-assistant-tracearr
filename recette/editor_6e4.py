"""Standalone Chromium receipt using the distributed cards/editor, not the prototype."""
import argparse
import json
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
MODULE = ROOT / "custom_components/tracearr_ha/frontend/tracearr-card.js"
TYPE = "custom:tracearr-streams-card"
MUSIC = json.loads((ROOT / "tests/fixtures/music_streams.json").read_text())["jellyfin"]

SHELL = """<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root { color-scheme:light; --primary-text-color:#192732; --secondary-text-color:#435663;
  --card-background-color:#fff; --secondary-background-color:#edf3f6; --divider-color:#a7b8c2; --accent-color:#008190; }
:root[data-dark] { color-scheme:dark; --primary-text-color:#e7f4fa; --secondary-text-color:#b9cbd5;
  --card-background-color:#172630; --secondary-background-color:#223743; --divider-color:#526d7a; --accent-color:#6ce0e7; }
body { background:var(--secondary-background-color); color:var(--primary-text-color); font:14px system-ui; margin:0; padding:16px; }
main { margin:auto; max-width:1040px; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,.93fr); gap:16px; align-items:start; }
main>section { padding:12px; min-width:0; background:var(--card-background-color); border-radius:12px; }
main>aside { position:sticky; top:16px; min-width:0; } ha-card { display:block; background:var(--card-background-color); }
header { max-width:1040px; margin:0 auto 14px; }
@media(max-width:740px){main{grid-template-columns:minmax(0,1fr)}main>aside{position:static}}
</style><header><strong>Tracearr HA · 6E.4</strong> — Chromium / fixtures</header>
<main><section id="editor"></section><aside id="card"></aside></main>"""

LEGACY = {
    "type": TYPE, "compact": True, "show_paused": False, "show_remaining": False,
    "filter_media_types": [], "grid_options": {"columns": 6, "rows": "auto"},
    "visibility": [{"condition": "screen", "media_query": "(min-width: 0px)"}],
    "external": {"preserve": [False, None]}, "aliases": {"Plex:Camille": "Camille"},
    "avatars": {"sample": "https://example.invalid/sample.png"},
    "filter_server": "stored-server", "filter_user": "stored-user", "entry_id": "stored-instance",
    "carousel_interval": 23, "header_badge_order": "streams,entity:legacy-0",
    "header_entity_badges": [{"entity": "counter.example", "extra": "keep"}],
    "header_metric_settings": {"streams": {"extra": 9, "align": "center"}},
}


def mount(page, dark=False, language="fr", config=None, music_transcode=False):
    page.set_content(SHELL)
    page.add_script_tag(path=MODULE)
    page.evaluate("""([dark, language, config, music, musicTranscode])=>{
      if (dark) document.documentElement.setAttribute('data-dark','');
      const empty = {state:'playing',duration_ms:360000,progress_ms:100000,started_at:'2025-01-01',
        server_id:'plex',server_name:'Plex Studio',server_type:'plex',username:'Camille',device:'Apple TV',bitrate:4200};
      const movie = {...empty,id:'v',media_type:'movie',media_title:'The Quiet Orbit',year:2025,resolution:'4K',
        source_video_width:3840,source_video_height:2160,source_video_codec:'hevc',source_video_details:{dynamicRange:'HDR10+'},
        source_audio_codec:'eac3',source_audio_details:{atmos:true},source_audio_channels:8,
        video_decision:'transcode',audio_decision:'transcode',stream_video_codec:'h264',stream_audio_codec:'aac',
        stream_video_details:{width:1920,height:1080},stream_audio_details:{channels:2},
        transcode_info:{sourceContainer:'mkv',streamContainer:'mp4'},is_transcode:true};
      const song = {...empty,...music,id:'m',media_type:'track',media_title:'Signal de minuit',artist_name:'Studio Sillage',
        album_name:'Atlas nocturne',source_audio_codec:'flac',stream_audio_codec:'flac',audio_decision:'directplay',
        bitrate:1200,server_id:'jellyfin',server_name:'Jellyfin Studio',server_type:'jellyfin',username:'Noa',
        started_at:'2024-01-01',poster_url:null,user_avatar_url:null};
      if (musicTranscode) Object.assign(song,{
        state:'playing',stream_audio_codec:'aac',stream_audio_codec_display:'AAC',audio_decision:'transcode',is_transcode:true
      });
      const payload = {entries:[{id:'studio',name:'Studio',servers:[{server_id:'plex',server_name:'Plex Studio'},
        {server_id:'jellyfin',server_name:'Jellyfin Studio'}],streams:[movie,song]}, {id:'annex',name:'Annexe',streams:[]}]};
      const connection = {sendMessagePromise:async()=>payload,subscribeMessage:async fn=>{queueMicrotask(()=>fn(payload));return ()=>{};}};
      const hass = {language,themes:{darkMode:dark},states:{'counter.example':{state:'0',attributes:{friendly_name:'Example'}}},connection};
      const type=config?.type||'custom:tracearr-streams-card';
      const card=document.createElement(type.slice(7)), editor=card.constructor.getConfigElement();
      const saved=config||{...card.constructor.getStubConfig(),type};
      window.events=[]; window.card=card; window.editor=editor; window.hassFixture=hass; window.initial=saved;
      editor.setConfig(saved); card.setConfig(saved); editor.hass=hass; card.hass=hass;
      editor.addEventListener('config-changed',e=>{
        window.events.push(structuredClone(e.detail.config));
        card.setConfig(e.detail.config);
        editor.setConfig(structuredClone(e.detail.config)); // native dialog echo, no settings storage
      });
      document.querySelector('#editor').append(editor); document.querySelector('#card').append(card);
    }""", [dark, language, config, MUSIC, music_transcode])
    page.locator("tracearr-card-editor [data-field=show_paused]").wait_for()


def shot(page, dest):
    page.evaluate("scrollTo(0,0)")
    with Image.open(BytesIO(page.screenshot(full_page=True, animations="disabled"))) as image:
        image.save(dest, quality=90)


def run(browser, output):
    page = browser.new_page(viewport={"width": 1120, "height": 860})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    mount(page, config=LEGACY)
    editor = page.locator("tracearr-card-editor")
    loc = editor.locator
    events = lambda: page.evaluate("events")
    go = lambda p: loc(f'[data-page="{p}"]').click()
    gear = loc('[data-page="carousel"]')
    assert loc(".editor-menu button").count() == 8 and gear.get_attribute("aria-disabled") == "true"
    gear.press("Enter")
    assert events() == []
    go("styles")
    assert loc("[name=transcode]").count() == 2 and loc("[name=transcode]:checked").count() == 0
    assert loc(".style-options .stream-indicator").count() == 0
    page.evaluate("editor.hass={...hassFixture,language:'en'}")
    assert "Destination only" in loc(".mode-option").first.inner_text() and events() == []
    go("home")
    go("appearance")
    assert loc("[data-field=compact]").count() == 0
    loc("[data-field=font_size]").fill("16")
    # A change caused by leaving the number must not swallow the next click.
    go("home")
    assert events() == [{**LEGACY, "font_size": 16}]
    assert loc("[data-field=entry_id]").input_value() == "stored-instance"
    go("filters")
    assert loc("[data-field=filter_user]").input_value() == "stored-user"
    assert loc("[data-field=filter_server]").input_value() == "stored-server"
    go("home")
    loc('[data-field=mode][value=list]').press("ArrowRight")
    assert loc('[data-field=mode][value=carousel]').is_checked()
    gear.press("Enter")
    assert loc("#editor-title").inner_text() == "Carousel settings"
    loc("[data-field=carousel_autoplay]").check()
    assert loc("[data-field=carousel_interval]").input_value() == "23"
    go("home")
    assert gear.evaluate("el=>el.getRootNode().activeElement===el")
    loc('[data-field=mode][value=list]').check()
    assert events()[-1]["carousel_interval"] == 23 and "technical_transcode_mode" not in events()[-1]
    go("header")
    loc('[data-badge-detail="entity:legacy-0"]').click()
    assert loc("ha-entity-picker").count() == 1
    loc('[data-entity-fallback="0"]').fill("sensor.studio")
    loc('[data-entity-fallback="0"]').press("Tab")
    assert events()[-1]["header_entity_badges"] == [{"entity": "sensor.studio", "extra": "keep"}]
    loc('[data-badge-detail="streams"]').click()
    loc('[data-metric-setting="normal_mode"]').select_option("custom")
    loc('[data-metric-setting="normal_custom_color"][data-hex]').fill("#4488ab")
    loc('[data-metric-setting="normal_custom_color"][data-hex]').press("Tab")
    loc('[data-metric-setting="zero_color_mode"]').select_option("custom")
    loc('[data-metric-setting="zero_custom_color"][data-hex]').fill("#952baa")
    loc('[data-metric-setting="zero_custom_color"][data-hex]').press("Tab")
    assert events()[-1]["header_metric_settings"]["streams"] == {
        "extra": 9, "align": "center", "normal_custom_color": "#4488ab",
        "zero_color_mode": "custom", "zero_custom_color": "#952baa",
    }
    assert loc("#badge-options .samples [style*='#952baa']").count() == 3
    go("home")
    go("details")
    assert loc("[data-list=footer_field_order]").count() == 6
    loc("[data-field=show_codecs]").check()
    assert "technical_badge_visibility" not in events()[-1]
    loc("[data-tab=details][data-value=music]").click()
    assert loc("[data-list=footer_field_order]").count() == 4
    loc("[data-field=show_bitrate]").check()
    loc('[data-order=music_badge_order][data-index="6"][data-direction="-1"]').press("Enter")
    assert events()[-1]["music_badge_order"].endswith("bitrate,container")
    assert "bitrate" not in events()[-1].get("music_badge_visibility", {})
    go("home")
    go("metadata")
    loc('[data-tab=metadata][data-value=episode]').click()
    assert loc("[data-field=series_show_season]").count() == 1
    loc('[data-tab=metadata][data-value=track]').click()
    assert loc("[data-music-field=title]").count() == 1
    assert events()[-1]["filter_media_types"] == []
    assert not errors, errors
    page.close()

    page = browser.new_page(viewport={"width": 1120, "height": 900})
    page.on("pageerror", lambda error: errors.append(str(error)))
    mount(page)
    editor = page.locator("tracearr-card-editor")
    loc = editor.locator
    card = page.locator("#card tracearr-streams-card")
    assert card.locator(".stream .tech-conversion").count() > 0
    assert card.locator(".stream .tech-status").count() == 3
    assert card.locator('.media-flags').last.locator('[role=img]').count() == 1
    assert card.locator(".media-flags").first.evaluate(
        "e=>getComputedStyle(e).top==='12px' && getComputedStyle(e).right==='12px' && !e.textContent.trim()"
    )
    shot(page, output / "accueil-clair.webp")
    go("styles")
    assert loc('[name=transcode][value=source_to_destination]').is_checked()
    assert loc(".mode-option").last.locator(".tech-conversion").count() == 2
    assert loc(".style-options .stream-indicator").count() == 5
    shot(page, output / "styles-clair.webp")
    loc('[data-subdetail="technical-colors"] summary').click()
    loc("[data-tech-format]").select_option("flac")
    loc('[data-tech-color="flac"][data-hex]').fill("#ca675a")
    loc('[data-tech-color="flac"][data-hex]').press("Tab")
    assert events()[-1]["technical_badge_custom_colors"] == {"flac": "#ca675a"}
    loc('[data-tech-reset="flac"]').click()
    assert events()[-1]["technical_badge_custom_colors"] == {}
    loc("[data-style-mode]").select_option("independent")
    loc("[data-tab=styleFamily][data-value=indicator]").click()
    assert loc(".style-options .technical").count() == 0
    loc("[data-style=minimal]").click()
    assert card.locator(".media-flags .tech-minimal").count() == 3
    assert card.locator(".meta .tech-premium").count() >= 1
    loc("[data-field=badge_harmonization]").uncheck()
    assert card.locator(".media-flags .tech-minimal,.stream .tech-conversion").count() == 0
    loc("[data-field=badge_harmonization]").check()
    go("home")
    go("details")
    loc('[data-list=technical_badge_order]').last.locator(".order-grip").drag_to(loc('[data-list=technical_badge_order]').first)
    assert events()[-1]["technical_badge_order"].startswith("bitrate,")
    assert events()[-1]["badge_styles"]["indicator"] == "minimal"
    page.evaluate("""() => card.setConfig({...initial,show_title:false,header_show_bandwidth:true,header_show_audio:true,
      header_metric_settings:{streams:{align:'left'},bandwidth:{align:'center'},audio:{align:'right'}}})""")
    assert card.locator(".head-metrics").evaluate("""el=>{
      const box=sel=>el.querySelector(sel).getBoundingClientRect();
      const l=box('.align-left'), m=box('.align-center'), r=box('.align-right');
      return l.right<=m.left && m.right<=r.left && Math.abs(l.y-r.y)<2 && Math.abs(l.y-m.y)<2;
    }""")
    page.close()

    for width, dark, locale in ((320, True, "en"), (390, True, "en"), (768, False, "fr")):
        page = browser.new_page(viewport={"width": width, "height": 850}, has_touch=True)
        page.on("pageerror", lambda error: errors.append(str(error)))
        mount(page,dark,locale)
        loc=page.locator("tracearr-card-editor").locator
        for sub in ("header", "viewer", "metadata", "details", "styles", "network"):
            loc(f'[data-page="{sub}"]').tap()
            if sub=="header":
                loc('[data-badge-detail="streams"]').tap()
            assert page.evaluate("""() => document.documentElement.scrollWidth===innerWidth &&
              [...editor.shadowRoot.querySelectorAll('.editor,.order-row,.samples,.style-options')].every(e=>e.scrollWidth<=e.clientWidth+1)"""), (width,sub)
            assert page.evaluate("""() => [...card.shadowRoot.querySelectorAll('.stream,.info,.technical,.tech-modern-pair')]
              .every(e=>e.scrollWidth<=e.clientWidth+1)"""), (width,sub,"card")
            if sub=="details" and width==390:
                loc('[data-tab=details][data-value=music]').tap()
                shot(page,output / "details-mobile-sombre.webp")
            loc('[data-page=home]').tap()
        page.close()
    page=browser.new_page(viewport={"width": 1120, "height": 900})
    page.on("pageerror", lambda error: errors.append(str(error)))
    mount(page,True,"en",{"type":"custom:tracearr-stream-card", "selection":"account","selected_account":"plex:Camille"})
    loc=page.locator("tracearr-card-editor").locator
    assert loc(".editor-menu button").count()==8 and loc("[data-page=carousel],[data-field=mode]").count()==0
    assert loc("[data-field=selected_account]").input_value()=="plex:Camille"
    shot(page,output / "individuelle-historique-sombre.webp")
    assert not errors, errors
    print("OK: distributed editor and cards, DOM events, preservation, reorder, conversion, focus and responsive checks.")


def run_arrow(browser, output):
    path = "M2 14 L15 4 L12 14 L25 8 L25 3 L36 11 L25 20 L25 15 L7 22 L10 12 Z"
    for name, width, dark in (("clair", 1120, False), ("sombre", 1120, True), ("mobile", 320, True)):
        page = browser.new_page(viewport={"width": width, "height": 860})
        mount(page, dark=dark, music_transcode=True)
        editor = page.locator("tracearr-card-editor")
        card = page.locator("#card tracearr-streams-card")
        editor.locator('[data-page="styles"]').click()
        video = card.locator('.stream[data-session="v"]')
        music = card.locator('.stream[data-session="m"]')
        arrows = [
            video.locator('[data-tech="resolution"] .tech-conversion'),
            video.locator('[data-tech="audio_format"] .tech-conversion'),
            music.locator('[data-tech="audio_format"] .tech-conversion'),
            editor.locator('[data-preview="video"] [data-tech="resolution"] .tech-conversion'),
            editor.locator('.mode-option').last.locator('.tech-conversion').first,
        ]
        for arrow in arrows:
            assert arrow.get_attribute("viewBox") == "0 0 40 26"
            assert arrow.get_attribute("aria-hidden") == "true"
            assert arrow.locator("path").get_attribute("d") == path
            assert arrow.locator("path").get_attribute("fill") == "currentColor"
            assert arrow.evaluate("""svg=>{
                const s=getComputedStyle(svg), p=getComputedStyle(svg.querySelector('path'));
                const r=svg.getBoundingClientRect(), group=svg.parentElement.getBoundingClientRect();
                return p.stroke==='none' && p.fill===s.color && s.animationName==='none' &&
                  Math.abs((r.top+r.bottom-group.top-group.bottom)/2)<1 && r.width<=20;
            }""")
            assert arrow.evaluate("svg=>getComputedStyle(svg).color") == (
                "rgb(239, 165, 74)" if dark else "rgb(163, 78, 16)"
            )
        assert video.locator('[data-tech="container"] span[aria-hidden=true]').inner_text() == "→"
        assert video.locator('[data-tech="hdr"] .tech-conversion').count() == 0
        assert page.evaluate("""() => document.documentElement.scrollWidth===innerWidth &&
            [card,editor].every(host=>[...host.shadowRoot.querySelectorAll('.tech-modern-pair,.technical')]
              .every(el=>el.scrollWidth<=el.clientWidth+1))""")
        shot(page, output / f"fleche-{name}.webp")
        page.close()
    print("OK: exact filled path, real video/audio/music and editor, centered, no overflow, three captures.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    parser.add_argument("--arrow-only", action="store_true", help="Run only the 6E.4.1 SVG receipt")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        try:
            print(browser.version)
            (run_arrow if args.arrow_only else run)(browser,args.output)
        finally:
            browser.close()
