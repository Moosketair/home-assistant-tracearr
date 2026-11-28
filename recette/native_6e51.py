"""Targeted 6E.5.1 real Lovelace follow-up using the independent isolated bench."""
import argparse
import json
from pathlib import Path
import subprocess
import sys


STABLE = "77e5f1fb75470dca670ab47c7a3050d9cfec9c6c"
METRICS = tuple(f"header_show_{k}" for k in ("video", "audio", "both", "transcodes_total"))
RAW = ["track", "future_type", "episode", "movie", "other"]
ALIASES = {"a=b": "Alias historique", "Camille": "Camille"}


def run(audit, which, out, ref, picker_only):
    sys.path.insert(0, str(audit))
    import native as n

    n.ROOT = Path(__file__).resolve().parents[1]
    ref = subprocess.check_output(["git","rev-parse",f"{ref}^{{commit}}"],cwd=n.ROOT,text=True).strip()
    n.CANDIDATE = ref
    install = n.install_cases
    call = n.call

    def seed(page):
        def seed_call(page, command, **kwargs):
            if command=="lovelace/config/save":
                cards=kwargs["config"]["views"][1]["sections"][0]["cards"]
                cards[0].update(aliases=ALIASES,filter_media_types=RAW)
                if picker_only:
                    cards.append({"type": "tile", "entity": "sensor.recette"})
            return call(page,command,**kwargs)
        n.call=seed_call
        try:
            install(page)
        finally:
            n.call=call

    n.install_cases = seed

    def focused(page, proof, events):
        def equal(stage, actual, expected):
            if actual != expected:
                if isinstance(actual, dict) and isinstance(expected, dict):
                    actual, expected = (
                        {k: cfg.get(k) for k in actual.keys() | expected.keys() if k not in actual or k not in expected or actual[k] != expected[k]}
                        for cfg in (actual, expected)
                    )
                raise AssertionError(f"{stage}: actual={actual!r}, expected={expected!r}")

        def activate(element):
            # Trigger controls without Playwright's automatic scroll/focus,
            # which can dismiss the minimal dashboard's overlay.
            element.evaluate("e=>e.click()")

        def go(form, key):
            activate(form.locator(f'[data-page="{key}"]'))

        def closed():
            n.expect(n.dialog_for(page).locator("ha-dialog[open]")).to_have_count(0)

        def reload_dashboard():
            # Reopen on a fresh document, not during HA's post-save
            # dashboard update (which can dismiss a newly opened dialog).
            page.reload()
            n.expect(page.locator("hui-sections-view")).to_be_visible()
            n.edit_mode(page)
            page.evaluate("""()=>{
                window.auditEvents=[];
                window.addEventListener('config-changed',e=>{
                    if(e.composedPath()[0]?.localName==='tracearr-card-editor')
                        auditEvents.push(structuredClone(e.detail.config));
                },true);
            }""")

        def open_tracearr():
            closed()
            return n.edit(page, 0)

        def snapshot():
            return n.saved(page, 1)[0]

        def yaml_state(dialog):
            toggle = n.yaml_toggle(dialog)
            def switch():
                toggle.evaluate("e=>(e.shadowRoot?.querySelector('button') ?? e).click()")
            switch()
            raw = n.ystate(dialog)
            switch()
            return raw

        def save(dialog):
            button=dialog.locator("ha-dialog-footer ha-button[slot=primaryAction], div[slot=primaryAction] mwc-button:not([dialogInitialFocus])").first
            activate(button)
            closed()
            if which=="min":
                n.expect(page.get_by_text("Enregistré avec succès", exact=True).first).to_be_visible()

        initial = snapshot()
        if picker_only:
            def is_defined():
                return page.evaluate("Boolean(customElements.get('ha-entity-picker'))")

            def picker():
                # Measure HA registration on the actual HA page independent
                # of opening/closing Tracearr's dialog while the tile editor
                # bootstraps the native picker.
                page.evaluate("""c=>{
                    document.querySelector('#tracearr-picker-probe')?.remove();
                    const e=document.createElement('tracearr-card-editor');e.id='tracearr-picker-probe';
                    e.hass=document.querySelector('home-assistant').hass;
                    e.setConfig(c);document.body.append(e);
                }""", initial)
                form=page.locator("#tracearr-picker-probe")
                if ref != STABLE:
                    go(form, "header")
                    activate(form.locator('[data-badge-detail="entity:audit-stable"]'))
                else:
                    for selector in ('[data-section="header"]', '[data-subdetail="entities"]', '[data-subdetail="entity-audit-stable"]'):
                        activate(form.locator(f"{selector} > summary"))
                element = form.locator("ha-entity-picker")
                if is_defined():
                    n.expect(element.locator("ha-generic-picker, ha-combo-box, ha-combo-box-light").first).to_be_attached()
                return form, {
                    "defined": is_defined(),
                    "rendered": element.evaluate("e=>!!e.shadowRoot?.firstElementChild"),
                    "manual": form.locator("[data-entity-fallback]").is_visible(),
                }

            form, cold = picker()
            equal("cold picker", cold, {"defined": False, "rendered": False, "manual": ref != STABLE})
            if cold["manual"]:
                field = form.locator("[data-entity-fallback]")
                field.evaluate("""e=>{e.value='sensor.recette_alt'; e.dispatchEvent(new Event('change',{bubbles:true}));}""")
                assert events()[-1]["header_entity_badges"][0]["entity"] == "sensor.recette_alt"
                assert events()[-1]["header_entity_badges"][0]["id"] == "audit-stable"
            page.locator("hui-card-edit-mode .control[tabindex='0']").nth(3).press("Enter")
            native = n.dialog_for(page)
            native.locator(".element-editor").first.wait_for()
            page.wait_for_function("Boolean(customElements.get('ha-entity-picker'))")
            _, warm = picker()
            assert warm == {"defined": True, "rendered": True, "manual": False}, {"cold": cold,"warm": warm}
            return {"cold": cold, "after_opening_native_tile": warm, "manual_edit_preserves_id": cold["manual"] or None}

        dialog, form = open_tracearr()
        activate(form.locator("[data-media-type=movie]"))
        media = ["track", "future_type", "episode", "other"]
        equal("P1-01 event", events()[-1]["filter_media_types"], media)
        equal("P1-01 YAML", yaml_state(dialog), {**initial, "filter_media_types": media})
        save(dialog)
        equal("P1-01 stored", snapshot(), {**initial, "filter_media_types": media})

        reload_dashboard()
        dialog, form = open_tracearr()
        go(form, "viewer")
        alias = form.locator('[data-map-field=aliases][data-map-index="1"][data-map-part=value]')
        alias.evaluate("""e=>{e.value='Nom= Studio'; e.dispatchEvent(new Event('change',{bubbles:true}));}""")
        aliases = {**ALIASES, "Camille": "Nom= Studio"}
        equal("P1-02 event", events()[-1]["aliases"], aliases)
        equal("P1-02 YAML", yaml_state(dialog)["aliases"], aliases)
        save(dialog)
        equal("P1-02 stored", snapshot(), {**initial, "filter_media_types": media, "aliases": aliases})

        reload_dashboard()
        dialog, form = open_tracearr()
        go(form, "header")
        boxes = [form.locator(f"[data-field={key}]") for key in METRICS]
        equal("P1-03 initial", [box.is_checked() for box in boxes], [True] * 4)
        activate(boxes[0])
        effective = [False, True, True, True]
        equal("P1-03 after click", [box.is_checked() for box in boxes], effective)
        expected = {**initial, "filter_media_types": media, "aliases": aliases, **dict(zip(METRICS, effective))}
        equal("P1-03 event", events()[-1], expected)
        equal("P1-03 YAML", yaml_state(dialog), expected)
        save(dialog)
        equal("P1-03 stored", snapshot(), expected)
        reload_dashboard()
        dialog, form = open_tracearr()
        go(form, "header")
        equal("P1-03 reopened", [box.is_checked() for box in boxes], effective)
        n.close(dialog)
        return {"filter": media, "aliases": aliases, "metrics": effective, "saved_and_reopened": True}

    n.native_filter = focused
    n.create = lambda *_: {"scope": "not replayed"}
    n.run(which, out, focused=True)
    result = json.loads((audit / out / "preuves/results.json").read_text())
    assert "limite" not in result["native_filter_probe"] and result["after_reload_equal"], result


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("which", choices=("min", "current"))
    p.add_argument("out")
    p.add_argument("--audit", type=Path, default=Path("/tmp/opencode/tracearr-6e5-audit"))
    p.add_argument("--ref", default="HEAD")
    p.add_argument("--picker-only", action="store_true")
    args = p.parse_args()
    assert args.out.startswith("run-6e51-") and Path(args.out).name == args.out
    run(args.audit.resolve(), args.which, args.out, args.ref, args.picker_only)
