"""Targeted 6E.5.1 real Lovelace follow-up using the independent isolated bench."""
import argparse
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

    def seed(page):
        install(page)
        cfg = n.call(page, "lovelace/config", url_path="lovelace")
        cards = cfg["views"][1]["sections"][0]["cards"]
        cards[0].update(aliases=ALIASES, filter_media_types=RAW)
        cards.append({"type": "tile", "entity": "sensor.recette"})
        n.call(page, "lovelace/config/save", url_path="lovelace", config=cfg)

    n.install_cases = seed

    def focused(page, proof, events):
        def snapshot():
            return n.saved(page, 1)[0]

        def yaml_state(dialog):
            n.yaml_toggle(dialog).click()
            raw = n.ystate(dialog)
            n.yaml_toggle(dialog).click()
            return raw

        initial = snapshot()
        if picker_only:
            def is_defined():
                return page.evaluate("Boolean(customElements.get('ha-entity-picker'))")

            def picker():
                dialog, form = n.edit(page, 0)
                if ref != STABLE:
                    n.go(form, "header")
                    form.locator('[data-badge-detail="entity:audit-stable"]').press("Enter")
                else:
                    form.locator('[data-subdetail="entities"] summary').click()
                    form.locator('[data-subdetail="entity-audit-stable"] summary').click()
                element = form.locator("ha-entity-picker")
                return dialog, form, {
                    "defined": is_defined(),
                    "visible": element.is_visible() and element.evaluate("e=>!!e.shadowRoot"),
                    "manual": form.locator("[data-entity-fallback]").is_visible(),
                }

            dialog, form, cold = picker()
            if cold["manual"]:
                field = form.locator("[data-entity-fallback]")
                field.fill("sensor.recette_alt")
                field.press("Tab")
                assert events()[-1]["header_entity_badges"][0]["entity"] == "sensor.recette_alt"
                assert events()[-1]["header_entity_badges"][0]["id"] == "audit-stable"
            n.close(dialog)
            page.locator("hui-card-edit-mode .control[tabindex='0']").nth(3).press("Enter")
            native = n.dialog_for(page)
            native.locator(".element-editor").first.wait_for()
            page.wait_for_function("Boolean(customElements.get('ha-entity-picker'))")
            native.locator("mwc-button[dialogInitialFocus], ha-dialog-footer ha-button[slot=secondaryAction]:not(.gui-mode-button)").first.click()
            dialog, _, warm = picker()
            n.close(dialog)
            assert warm == {"defined": True, "visible": True, "manual": False}, warm
            return {"cold": cold, "after_opening_native_tile": warm}

        dialog, form = n.edit(page, 0)
        form.locator("[data-media-type=movie]").uncheck()
        media = ["track", "future_type", "episode", "other"]
        assert events()[-1]["filter_media_types"] == media
        assert yaml_state(dialog) == {**initial, "filter_media_types": media}
        n.save(dialog)
        assert snapshot() == {**initial, "filter_media_types": media}

        dialog, form = n.edit(page, 0)
        n.go(form, "viewer")
        alias = form.locator('[data-map-field=aliases][data-map-index="1"][data-map-part=value]')
        alias.fill("Nom= Studio")
        alias.press("Tab")
        aliases = {**ALIASES, "Camille": "Nom= Studio"}
        assert events()[-1]["aliases"] == aliases
        assert yaml_state(dialog)["aliases"] == aliases
        n.save(dialog)
        assert snapshot() == {**initial, "filter_media_types": media, "aliases": aliases}

        dialog, form = n.edit(page, 0)
        n.go(form, "header")
        boxes = [form.locator(f"[data-field={key}]") for key in METRICS]
        assert all(box.is_checked() for box in boxes)
        boxes[0].press("Space")
        effective = [False, True, True, True]
        assert [box.is_checked() for box in boxes] == effective
        expected = {**initial, "filter_media_types": media, "aliases": aliases, **dict(zip(METRICS, effective))}
        assert events()[-1] == expected and yaml_state(dialog) == expected
        n.save(dialog)
        assert snapshot() == expected
        dialog, form = n.edit(page, 0)
        n.go(form, "header")
        assert [box.is_checked() for box in boxes] == effective
        n.close(dialog)
        return {"filter": media, "aliases": aliases, "metrics": effective, "saved_and_reopened": True}

    n.native_filter = focused
    n.create = lambda *_: {"scope": "not replayed"}
    n.run(which, out, focused=True)
    import json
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
