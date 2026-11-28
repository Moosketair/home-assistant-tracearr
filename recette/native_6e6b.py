"""Targeted 6E.6.B checks on the independent loopback Lovelace bench."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
BASE = "64581a62b765fe22b91ead3230a0247f4061d25e"
AUDIT = Path("/tmp/opencode/tracearr-6e5-audit")


def run(which, out, ref):
    sys.path[:0] = [str(AUDIT), "/tmp/opencode/tracearr-6e52-audit"]
    from native_check import cards, cmp, page_go, press, reload
    import native as n

    n.ROOT = ROOT
    n.CANDIDATE = subprocess.check_output(["git", "rev-parse", ref], cwd=ROOT, text=True).strip()
    manifest = json.loads(subprocess.check_output(["git", "show", f"{n.CANDIDATE}:{n.COMPONENT}/manifest.json"], cwd=ROOT))
    n.RESOURCE = "/tracearr_ha/tracearr-card.js?v=" + manifest["version"]
    old_install, old_call = n.install_cases, n.call
    old = n.CANDIDATE == BASE

    def seed(page):
        def patched(p, command, **kwargs):
            if command == "lovelace/config/save":
                group, single, carousel = kwargs["config"]["views"][1]["sections"][0]["cards"]
                group.update(badge_harmonization=True, technical_transcode_mode="source_to_destination",
                             technical_badge_visibility={"audio_format": True, "audio_codec": True, "future": False},
                             music_badge_visibility={"audio_format": True, "audio_codec": True},
                             header_zero_color_mode="custom", header_zero_custom_color="#ffffff",
                             aliases={"a=b": "Intact"}, audio_separation={"future": {"keep": False}})
                single.update(selection="stream", stream_id="opus-track", technical_badge_style="premium",
                              music_badge_visibility={"audio_format": True, "audio_codec": True})
            return old_call(p, command, **kwargs)
        n.call = patched
        try:
            old_install(page)
        finally:
            n.call = old_call

    def geometry(form):
        return form.evaluate("""async e=>{
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const animations=[];
          for (let p=e;p;p=p.parentElement||p.getRootNode().host)
            animations.push(...p.getAnimations());
          await Promise.allSettled(animations.filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished));
          const r=e.shadowRoot, q=s=>r.querySelector(s), box=e=>{
            const {x,y,width,height}=e.getBoundingClientRect();return {x,y,width,height,layoutWidth:e.offsetWidth,layoutHeight:e.offsetHeight};};
          const gear=q('[data-page=carousel]'), row=q('.order-row'), color=q('.color-swatch');
          return {overflow:Math.max(0,e.scrollWidth-e.clientWidth),
            ...(gear&&{gear:box(gear),carousel:box(q('input[value=carousel]').closest('label')),
              separate:!gear.closest('.layout-option')}),
            ...(row&&{row:box(row),actions:[...row.querySelectorAll('button')].map(box)}),
            ...(color&&{swatch:box(color),fill:getComputedStyle(color).backgroundColor,
              picker:box(color.querySelector('input'))}),
            touch:{coarse:matchMedia('(any-pointer:coarse)').matches,width:innerWidth,panel:e.clientWidth,
              action:getComputedStyle(q('.editor')).getPropertyValue('--action-size'),
              layout:getComputedStyle(q('.editor')).getPropertyValue('--layout-size')}};
        }""")

    def audio(page, session):
        stream = page.locator("tracearr-streams-card").first.locator(f'[data-session="{session}"]')
        n.expect(stream).to_be_visible()
        return stream.locator('[data-tech="audio_format"],[data-tech="audio_codec"]').evaluate_all(
            "els=>Object.fromEntries(els.map(e=>[e.dataset.tech,[...e.querySelectorAll('strong')].map(s=>s.textContent)]))")

    def save(page, dialog, expected):
        primary = dialog.locator("ha-dialog-footer ha-button[slot=primaryAction], div[slot=primaryAction] mwc-button:not([dialogInitialFocus])").first
        primary.evaluate("e=>(e.shadowRoot?.querySelector('button')??e).click()")
        n.expect(dialog.locator("ha-dialog[open]")).to_have_count(0)
        if which == "min":
            n.expect(page.get_by_text("Enregistré avec succès", exact=True).first).to_be_visible()
        cmp("stockage", cards(page)[0], expected)
        return reload(page, editing=True)

    def yaml_tree(dialog):
        toggle = n.yaml_toggle(dialog)
        toggle.evaluate("e=>(e.shadowRoot?.querySelector('button')??e).click()")
        raw = n.ystate(dialog)
        toggle.evaluate("e=>(e.shadowRoot?.querySelector('button')??e).click()")
        return raw

    def snapshots(page, proof):
        dialog, form = n.edit(page, 0)
        home = geometry(form)
        gear = form.locator("[data-page=carousel]")
        assert gear.get_attribute("aria-disabled") == "true"
        if not old:
            assert home["separate"] and all(abs(home["gear"]["width"]-h)<1 for h in (home["gear"]["height"],home["carousel"]["height"])),home
            assert home["gear"]["x"] > home["carousel"]["x"] + home["carousel"]["width"]
        n.capture(page, proof, "01-disposition")
        page_go(form, "header")
        header = geometry(form)
        n.capture(page, proof, "02-badges")
        if not old:
            widths = {(b["width"], b["height"]) for b in header["actions"]}
            assert widths == {(34, 34)} or widths == {(44, 44)}, header
            assert header["row"]["height"] <= next(iter(widths))[0] + 8
            section = form.locator("[data-badge-add]").evaluate(
                "e=>getComputedStyle(e.closest('section').nextElementSibling).borderTopWidth")
            assert section == "1px"
            color = form.locator('.color-field:has([data-field=header_zero_custom_color])')
            color.scroll_into_view_if_needed()
            n.capture(page, proof, "03-couleur-et-separation")
            colors = geometry(form)
            assert colors["swatch"]["width"] == colors["swatch"]["height"]
            assert colors["picker"]["width"] >= colors["swatch"]["width"] - 2
            assert colors["fill"] == "rgb(255, 255, 255)"
            old_events = len(page.evaluate("auditEvents"))
            text = color.locator("[data-hex]")
            text.fill("#123")
            text.press("Tab")
            assert len(page.evaluate("auditEvents")) == old_events
            text.fill("#123456")
            assert color.locator(".color-swatch").evaluate("e=>getComputedStyle(e).backgroundColor") == "rgb(18, 52, 86)"
            assert len(page.evaluate("auditEvents")) == old_events
            text.press("Tab")
            assert page.evaluate("auditEvents.at(-1).header_zero_custom_color") == "#123456"
            picker = color.locator("input[type=color]")
            assert picker.input_value() == "#123456"
            picker.evaluate("""e=>{e.value='#000000';e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));}""")
            assert text.input_value() == "#000000"
            assert page.evaluate("auditEvents.at(-1).header_zero_custom_color") == "#000000"
            order = form.locator('[data-order=header_badge_order][data-index="0"][data-direction="1"]')
            order.press("Enter")
            assert page.evaluate("auditEvents.at(-1).header_badge_order.split(',').slice(0,2)") == ["entity:audit-stable","bandwidth"]
            press(form.locator('[data-badge-detail="streams"]'))
            form.locator('[data-metric-setting="normal_mode"]').select_option("custom")
            n.expect(form.locator('.color-swatch [data-metric-setting="normal_custom_color"]')).to_be_attached()
            n.capture(page, proof, "09-couleur-individuelle")
            page_go(form,"home")
            carousel = form.locator('[data-field="mode"][value=carousel]')
            carousel.press("Space")
            assert gear.get_attribute("aria-disabled") is None
            n.capture(page, proof, "10-carrousel-actif")
            gear.press("Enter")
            n.expect(form.locator('[data-section="carousel"]')).to_be_visible()
            form.locator('[data-page="home"]').press("Enter")
            assert gear.evaluate("e=>e.getRootNode().activeElement===e")
            press(form.locator('[data-page="appearance"]'))
            form.locator('[data-field="accent_color_mode"]').select_option("custom")
            n.expect(form.locator('.color-swatch [data-field="accent_custom_color"]')).to_be_attached()
            page_go(form,"home")
            page_go(form,"styles")
            press(form.locator('[data-subdetail="technical-colors"] > summary'))
            colors = form.locator('.color-field:has([data-tech-color])')
            n.expect(colors).to_be_visible()
            field = colors.locator('[data-hex]')
            field.fill("#a1b2c3")
            field.press("Tab")
            assert page.evaluate("auditEvents.at(-1).technical_badge_custom_colors['4k']") == "#a1b2c3"
            press(form.locator('[data-tech-reset="4k"]'))
            assert "4k" not in page.evaluate("auditEvents.at(-1).technical_badge_custom_colors")
        return {"home": home, "header": header}

    def mobile(page, proof):
        from urllib.parse import urlsplit
        ctx = page.context.browser.new_context(viewport={"width":390,"height":844}, has_touch=True, is_mobile=True,
            color_scheme="dark", storage_state=page.context.storage_state())
        ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).netloc==urlsplit(n.BASE).netloc else route.abort())
        p = ctx.new_page()
        p.set_default_timeout(6500)
        try:
            n.open_view(p,"lovelace/audit")
            n.edit_mode(p)
            p.evaluate("""()=>document.querySelector('home-assistant').dispatchEvent(
              new CustomEvent('settheme',{detail:{theme:'Audit test',dark:true},bubbles:true,composed:true}))""")
            dialog, form = n.edit(p, 0)
            n.expect(form).to_have_attribute("data-tech-dark","")
            theme = form.evaluate("e=>getComputedStyle(e).getPropertyValue('--card-background-color').trim()")
            home = geometry(form)
            n.capture(p, proof, "07-telephone-disposition")
            assert theme == "#151926", f"Thème mobile: {theme}"
            assert home["overflow"] == 0 and home["gear"]["layoutWidth"] == 44, home
            page_go(form,"header")
            header = geometry(form)
            n.capture(p, proof, "08-telephone-badges")
            assert header["overflow"] == 0, header
            assert all(a["layoutWidth"]==a["layoutHeight"]==44 for a in header["actions"]), header
            return {"home":home,"header":header}
        finally:
            ctx.close()

    def focus(page, proof, events):
        n.scenario("audio-6e6b")
        initial, single = cards(page)[:2]
        cmp("historique OPUS", audio(page, "opus-film"), {"audio_format":["OPUS"]})
        n.capture(page, proof, "04-opus-historique")
        if old:
            return {"before": snapshots(page, proof), "legacy_audio": True}
        dialog, form = n.edit(page,0)
        page_go(form,"details")
        assert not events()
        # An unrelated checkbox must preserve both policy and visibility maps.
        press(form.locator('[data-field="show_server"]'))
        unrelated = {**initial, "show_server": not initial.get("show_server", True)}
        cmp("sans rapport",events()[-1],unrelated)
        press(form.locator('[data-tech-visible="audio_format"]'))
        strict = {**unrelated, "audio_separation":{"future":{"keep":False},"video":True},
            "technical_badge_visibility":{**unrelated["technical_badge_visibility"],"audio_format":False}}
        cmp("première édition",events()[-1],strict)
        press(form.locator('[data-tech-visible="audio_format"]'))
        strict["technical_badge_visibility"]["audio_format"]=True
        cmp("événement vidéo",events()[-1],strict)
        cmp("YAML vidéo",yaml_tree(dialog),strict)
        events = save(page,dialog,strict)
        cmp("codec OPUS",audio(page,"opus-film"),{"audio_codec":["OPUS"]})
        cmp("deux badges distincts",audio(page,"atmos-episode"),{"audio_format":["ATMOS"],"audio_codec":["TRUEHD"]})
        cmp("musique non migrée",audio(page,"opus-track"),{"audio_format":["OPUS"]})
        n.capture(page, proof, "05-opus-et-atmos-truehd")
        dialog, form = n.edit(page,0)
        page_go(form,"details")
        assert form.locator('[data-tech-visible="audio_codec"]').is_checked()
        press(form.locator('[data-tech-visible="audio_codec"]'))
        strict["technical_badge_visibility"]["audio_codec"]=False
        cmp("YAML codec désactivé",yaml_tree(dialog),strict)
        events = save(page,dialog,strict)
        cmp("OPUS masqué",audio(page,"opus-film"),{})
        cmp("Atmos sans codec",audio(page,"atmos-episode"),{"audio_format":["ATMOS"]})
        n.capture(page, proof, "06-opus-desactive")
        dialog, form = n.edit(page,0)
        page_go(form,"details")
        press(form.locator('[data-tab=details][data-value=music]'))
        press(form.locator('[data-music-badge="audio_codec"]'))
        strict["audio_separation"]["music"]=True
        strict["music_badge_visibility"]["audio_codec"]=False
        cmp("événement musique",events()[-1],strict)
        cmp("YAML musique",yaml_tree(dialog),strict)
        events = save(page,dialog,strict)
        cmp("OPUS musique masqué",audio(page,"opus-track"),{})
        cmp("carte individuelle inchangée",cards(page)[1],single)
        result = {"audio_yml":True,"saved_and_reopened":True}
        if which=="current":
            result["mobile"]=mobile(page,proof)
            page.evaluate("""()=>document.querySelector('home-assistant').dispatchEvent(
              new CustomEvent('settheme',{detail:{theme:'Audit test',dark:false},bubbles:true,composed:true}))""")
            page.wait_for_function("""()=>getComputedStyle(document.querySelector('home-assistant'))
              .getPropertyValue('--card-background-color').trim()==='#f2f6ff'""")
            result["desktop"]=snapshots(page,proof)
        return result

    n.install_cases = seed
    def checked_focus(*args):
        try:
            return focus(*args)
        except Exception:
            import traceback
            traceback.print_exc()
            raise

    n.native_filter = checked_focus
    n.create = lambda *_: {"scope":"non rejoué"}
    n.run(which,out,focused=True)
    result = json.loads((AUDIT/out/"preuves/results.json").read_text())
    assert "limite" not in result["native_filter_probe"] and result["after_reload_equal"], result


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("which",choices=("min","current"))
    p.add_argument("out")
    p.add_argument("--ref",default="HEAD")
    args=p.parse_args()
    assert args.out.startswith("run-6e6b-") and Path(args.out).name==args.out
    run(args.which,args.out,args.ref)
