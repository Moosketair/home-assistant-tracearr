"""Compare both versions in the same isolated Lovelace dialog and theme."""
import argparse
from pathlib import Path
import sys

import native_6e6b as bench

BEFORE = "f8c66ba8580fbd52ab48132e20fbd14d053d9464"


def run(out, ref, before):
    sys.path[:0] = [str(bench.AUDIT), "/tmp/opencode/tracearr-6e52-audit"]
    import native as n
    from native_check import page_go, record, reload

    original = n.run

    def run_with_gears(*args, **kwargs):
        audio_probe = n.native_filter

        def probe(page, proof, events):
            def check(p, name, touch=False, dark=True):
                p.evaluate("""dark=>document.querySelector('home-assistant').dispatchEvent(
                  new CustomEvent('settheme',{detail:{theme:'Audit test',dark},bubbles:true,composed:true}))""", dark)
                p.wait_for_function("""color=>getComputedStyle(document.querySelector('home-assistant'))
                  .getPropertyValue('--card-background-color').trim()===color""", arg="#151926" if dark else "#f2f6ff")
                dialog, form = n.edit(p, 0)
                n.expect(form).to_have_attribute("data-tech-dark" if dark else "data-tech-light", "")
                gear = form.locator('[data-page="carousel"]')

                def metrics(controls, expected_sizes):
                    data = controls.evaluate_all("""buttons=>buttons.map(b=>{
                      const s=b.querySelector('svg'), a=getComputedStyle(s), c=getComputedStyle(b);
                      const p=s.querySelector('path'), g=p.getBBox(), br=b.getBoundingClientRect(), sr=s.getBoundingClientRect();
                      const d=(a,b,x,y)=>a[x]+a[y]/2-b[x]-b[y]/2;
                      return {button:[b.offsetWidth,b.offsetHeight],svg:[parseFloat(a.width),parseFloat(a.height)],
                        viewBox:s.getAttribute('viewBox'),path:p.getAttribute('d'),ink:[g.x,g.y,g.width,g.height],
                        center:[d(sr,br,'x','width'),d(sr,br,'y','height')],stroke:a.strokeWidth,paint:a.stroke,
                        color:c.color,background:c.backgroundColor,opacity:c.opacity,zoom:devicePixelRatio};})""")
                    for entry, size in zip(data, expected_sizes, strict=True):
                        assert entry["button"] == [size] * 2, entry
                        assert entry["svg"] == [17 if before else 22 if touch else 20] * 2, entry
                        assert entry["viewBox"] == "0 0 24 24" and entry["zoom"] == 1, entry
                        assert all(abs(v) <= 0.6 for v in entry["center"]), entry
                        assert entry["stroke"] == ("1.5px" if before else "2px"), entry
                        assert entry["paint"] == entry["color"], entry
                    return data

                def shot(locator, key):
                    locator.screenshot(path=proof/f"{name}-{key}.png", animations="disabled", scale="css")

                button_size = 44 if touch else 36
                n.expect(gear).to_have_attribute("aria-disabled", "true")
                shot(form.locator(".layout-options"), "01-liste")
                result = {"list": metrics(gear, [button_size])}
                if touch:
                    gear.tap(force=True)
                else:
                    gear.press("Enter")
                n.expect(form.locator('[data-section="home"]')).to_be_visible()
                carousel = form.locator('[data-field=mode][value=carousel]')
                if touch:
                    carousel.tap()
                else:
                    carousel.press("Space")
                assert gear.get_attribute("aria-disabled") is None
                shot(form.locator(".layout-options"), "02-carrousel")
                result["carousel"] = metrics(gear, [button_size])
                if touch:
                    gear.tap()
                else:
                    gear.press("Enter")
                n.expect(form.locator('[data-section="carousel"]')).to_be_visible()
                form.locator('[data-page="home"]').press("Enter")
                assert gear.evaluate("e=>e.getRootNode().activeElement===e")
                page_go(form, "header")
                stats = form.locator('[data-badge-detail="bandwidth"]')
                entity = form.locator('[data-badge-detail="entity:audit-stable"]')
                shot(form.locator(".order-row").first, "03-statistique")
                shot(form.locator(".order-row").nth(1), "04-entite")
                n.capture(p, proof, f"{name}-05-dialogue")
                results = metrics(form.locator(".order-row button.gear"), [44 if touch else 34] * 10)
                assert len({r["path"] for r in results + result["carousel"]}) == 1
                result["badges"] = results[0]
                result["arrow_color"] = form.locator(".move-controls svg").nth(1).evaluate("e=>getComputedStyle(e).stroke")
                assert result["arrow_color"] == results[0]["paint"]
                stats.press("Enter")
                n.expect(stats).to_have_attribute("aria-expanded", "true")
                entity.press("Enter")
                n.expect(entity).to_have_attribute("aria-expanded", "true")
                assert entity.evaluate("e=>e.getRootNode().activeElement===e")
                return result

            from urllib.parse import urlsplit
            mobile = page.context.browser.new_context(viewport={"width":390,"height":844}, has_touch=True,
                is_mobile=True, color_scheme="dark", storage_state=page.context.storage_state())
            mobile.route("**/*",lambda r:r.continue_() if urlsplit(r.request.url).netloc==urlsplit(n.BASE).netloc else r.abort())
            try:
                phone = mobile.new_page()
                phone.set_default_timeout(6500)
                n.open_view(phone, "lovelace/audit")
                n.edit_mode(phone)
                measurements = {"mobile": check(phone, "mobile", True)}
            finally:
                mobile.close()
            measurements["desktop"] = check(page, "desktop")
            # Discard the temporary carousel selection before verifying stored YAML.
            events = reload(page, editing=True)
            if not before:
                measurements["light"] = check(page, "light", dark=False)
                events = reload(page, editing=True)
            _, single = n.edit(page, 1)
            assert single.locator("button.layout-gear").count() == 0
            events = reload(page, editing=True)
            if not before:
                # The beta 2 test replays the audio transition and captures real stream cards.
                measurements["audio"] = audio_probe(page, proof, events)["audio_yml"]
            return measurements

        n.native_filter = probe
        return original(*args, **kwargs)

    n.run = run_with_gears
    bench.run("current", out, ref)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("out")
    parser.add_argument("--before", action="store_true")
    args = parser.parse_args()
    assert args.out.startswith("run-6e6c-") and Path(args.out).name == args.out
    run(args.out, BEFORE if args.before else "HEAD", args.before)
