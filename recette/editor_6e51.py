"""Focused Chromium regressions for raw YAML, legacy fallback and editor redraw."""
import argparse
from pathlib import Path

from editor_6e4 import TYPE, mount, sync_playwright

TYPES = [TYPE, "custom:tracearr-stream-card"]
MEDIA = ("movie", "episode", "track", "other")
METRICS = tuple(f"header_show_{k}" for k in ("video", "audio", "both", "transcodes_total"))
OTHER = {"compact": True, "grid_options": {"columns": 6}, "extension": {"retained": [False, []]}}


def run(browser):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    form = page.locator("tracearr-card-editor")
    loc = form.locator
    events = lambda: page.evaluate("events")

    def load(config):
        if not form.count() or page.evaluate("card.localName") != config["type"].removeprefix("custom:"):
            mount(page, config=config)
        page.evaluate("""c=>{editor._page='home'; editor.setConfig(c); editor.render(); card.setConfig(c); window.events=[];}""", config)

    def emitted(expected):
        assert events()[-1] == expected, events()[-1]

    def check_media(k, on):
        loc(f'[data-media-type="{k}"]').set_checked(on)

    for kind in TYPES:
        base = {"type": kind, **OTHER}
        load({**base, "filter_media_types": ["track", "future_type", "episode", "movie"]})
        check_media("movie", False)
        emitted({**base, "filter_media_types": ["track", "future_type", "episode"]})
        check_media("movie", True)
        emitted({**base, "filter_media_types": ["track", "future_type", "episode", "movie"]})
        for k in ("movie", "track", "episode"):
            check_media(k, False)
        all_off = {**base, "filter_media_types": ["future_type"], "filter_media_types_explicit": True}
        emitted(all_off)
        assert loc("[data-media-type]:checked").count() == 0
        load(all_off)
        assert loc("[data-media-type]:checked").count() == 0
        check_media("other", True)
        emitted({**all_off, "filter_media_types": ["future_type", "other"]})
        load({**base, "filter_media_types": ["track", "episode", "movie", "future_type", "movie"]})
        check_media("movie", False)
        emitted({**base, "filter_media_types": ["track", "episode", "future_type"]})
        load(base)
        assert loc("[data-media-type]:checked").count() == 4 and not events()
        check_media("movie", False)
        emitted({**base, "filter_media_types": ["episode", "track", "other"]})
        load({**base, "filter_media_types": []})
        assert loc("[data-media-type]:checked").count() == 0 and not events()
        check_media("track", True)
        emitted({**base, "filter_media_types": ["track"]})
        check_media("track", False)
        emitted({**base, "filter_media_types": []})
        load({**base, "filter_media_types": ["future_type"]})
        assert loc("[data-media-type]:checked").count() == 4
        check_media("movie", False)
        emitted({**base, "filter_media_types": ["future_type", "episode", "track", "other"]})

    def leave(field, text):
        field.fill(text)
        field.press("Tab")

    def map_input(field, index, part="value"):
        return loc(f'[data-map-field="{field}"][data-map-index="{index}"][data-map-part="{part}"]')

    initial = {"type": TYPE, **OTHER,
               "aliases": {"a=b": "Alias historique", "Camille": "Camille", "a": " distinct ", "plex: Élodie ": "été=\n "},
               "avatars": {"a=b": "https://example.invalid/?id=x=y", "Camille": "https://example.invalid/image"},
               "bitrate_scope": "remote", "network_locations": {"device:a=b": "local", "Camille": "remote"}}
    load(initial)
    resolve = lambda: page.evaluate("""() => ['a=b','a','Camille',' Élodie '].map(username=>card._name({}, {username,server_type:'plex'}))""")
    assert resolve() == ["Alias historique", " distinct ", "Camille", "été=\n "]
    loc("[data-page=viewer]").click()
    leave(map_input("aliases", 1), "Nom")  # exact P1-02 fixture plus canaries
    current = {**initial, "aliases": {**initial["aliases"], "Camille": "Nom"}}
    emitted(current)
    assert resolve() == ["Alias historique", " distinct ", "Nom", "été=\n "]
    leave(map_input("aliases", 1), "  Nom=É  ")
    current["aliases"]["Camille"] = "  Nom=É  "
    emitted(current)
    leave(map_input("aliases", 0, "key"), "a")
    emitted(current)
    assert not map_input("aliases", 0, "key").evaluate("el=>el.validity.valid")
    leave(map_input("aliases", 0, "key"), "plex:a=b")
    current["aliases"]["plex:a=b"] = current["aliases"].pop("a=b")
    emitted(current)
    leave(map_input("aliases", 0), "repris")
    current["aliases"]["plex:a=b"] = "repris"
    emitted(current)
    assert resolve()[0] == "repris"
    leave(map_input("avatars", 1), "https://example.invalid/image?q=1=2")
    current["avatars"]["Camille"] = "https://example.invalid/image?q=1=2"
    emitted(current)
    loc("[data-page=home]").click()
    loc("[data-page=network]").click()
    leave(map_input("network_locations", 1), "local")
    current["network_locations"]["Camille"] = "local"
    emitted(current)
    loc('[data-map-add="network_locations"]').click()
    with_new = {**current, "network_locations": {**current["network_locations"], "Nouvelle clé": ""}}
    emitted(with_new)
    loc('[data-map-remove="network_locations"][data-map-index="2"]').click()
    emitted(current)
    raw = "\n  a=b=Alias historique  \nCamille=Camille\n# ligne conservée\nplex:Élodie=été=x"
    load({"type": TYPE, **OTHER, "aliases": raw})
    loc("[data-page=viewer]").click()
    assert loc("[data-field=aliases]").input_value() == raw
    for name in ("Nom", "X=Y"):
        next_text = raw.replace("Camille=Camille", f"Camille={name}")
        leave(loc("[data-field=aliases]"), next_text)
        emitted({"type": TYPE, **OTHER, "aliases": next_text})
        assert resolve()[2] == name

    # Integer-like keys are enumerated before other keys after a redraw.
    # A passive redraw must restore the draft to the same row, not the old index.
    load({"type": TYPE, "aliases": {"Camille": "Nom", "alice": "Alice"}})
    loc("[data-page=viewer]").click()
    leave(map_input("aliases", 1, "key"), "42")
    map_input("aliases", 0).fill("Nouveau nom")
    page.evaluate("editor.hass={...hassFixture,language:'en'}")
    assert map_input("aliases", 0).input_value() == "Alice"
    assert map_input("aliases", 1).input_value() == "Nouveau nom"
    map_input("aliases", 1).press("Tab")
    emitted({"type": TYPE, "aliases": {"42": "Alice", "Camille": "Nouveau nom"}})
    page.evaluate("editor.hass=hassFixture")

    # Stable reading semantics: all-on only if the old flag is truthy and
    # none of the four individual keys exist. Reopen the emitted YAML.
    for kind in TYPES:
        for config in ({}, {"show_transcodes": False}, {"show_transcodes": True},
                       {"show_transcodes": True, METRICS[0]: False, METRICS[2]: True},
                       {"show_transcodes": False, METRICS[1]: True},
                       {METRICS[0]: True, METRICS[3]: False}):
            for target in METRICS:
                initial = {"type": kind, **OTHER, **config}
                inherited = config.get("show_transcodes") and not any(k in config for k in METRICS)
                states = {k: bool(config.get(k, inherited)) for k in METRICS}
                load(initial)
                loc("[data-page=header]").click()
                assert not events()
                assert [loc(f"[data-field={k}]").is_checked() for k in METRICS] == list(states.values())
                active = lambda: page.evaluate(
                    """keys=>keys.map(k=>!!card.shadowRoot.querySelector(`[data-badge="${k.slice(12)}"]`))""", METRICS
                )
                assert active() == list(states.values())
                expected = {**initial, **(states if inherited else {})}
                for value in (not states[target], states[target]):
                    loc(f"[data-field={target}]").set_checked(value)
                    expected[target] = value
                    emitted(expected)
                    wanted = {**states, target: value}
                    assert page.evaluate("(keys)=>keys.map(k=>card._config[k])", METRICS) == list(wanted.values())
                    assert active() == list(wanted.values())
                    load(expected)
                    loc("[data-page=header]").click()
                    assert [loc(f"[data-field={k}]").is_checked() for k in METRICS] == list(wanted.values())

    load({"type": TYPE, "title": "Titre stocké"})
    field = loc("[data-field=title]")
    field.fill("Brouillon sans blur")
    field.evaluate("el=>el.setSelectionRange(2,6,'backward')")
    page.evaluate("editor.hass={...hassFixture,language:'en'}")
    assert not events() and field.input_value() == "Brouillon sans blur"
    assert field.evaluate("el=>[el.selectionStart,el.selectionEnd,el.selectionDirection]") == [2, 6, "backward"]
    for stage in ("first", "reconnect"):
        page.evaluate("""stage=>{
          if (stage==='first') editor.hass={...hassFixture,language:'en',connection:undefined};
          editor.hass={...hassFixture,language:'en',connection:{sendMessagePromise:()=>new Promise(r=>window.deliver=r)}};
        }""", stage)
        page.evaluate("async()=>{deliver({entries:[]});await Promise.resolve()}")
        assert not events() and field.input_value() == "Brouillon sans blur"
        assert field.evaluate("el=>[el.selectionStart,el.selectionEnd]") == [2, 6]
    field.press("Tab")
    emitted({"type": TYPE, "title": "Brouillon sans blur"})
    assert len(events()) == 1
    field.focus()
    page.evaluate("editor.hass={...hassFixture,language:'fr'}")
    field.press("Tab")
    assert len(events()) == 1
    for selection in ("constructor", "toString", "__proto__", "unsupported"):
        c = {"type": TYPES[1], "selection": selection}
        load(c)
        assert page.evaluate("editor._raw.selection") == selection and not events()
        loc("[data-field=selection]").select_option("recent")
        emitted({**c, "selection": "recent"})

    page.evaluate("""()=>{window.statusFixture={id:'status',video_decision:'directplay',audio_decision:'transcode'};
      window.iconSamples=({style,dark})=>{const c=card._config;
        card.setConfig({badge_harmonization:true,badge_styles:{common:style},show_poster:false,show_avatar:false});
        card.toggleAttribute('data-tech-dark',dark);
        card.style.setProperty('--card-background-color',dark?'#252e3b':'#fff');
        const probe=document.createElement('div'); probe.innerHTML=card._streamCard({},statusFixture);
        card.shadowRoot.append(probe);
        const luminance=rgb=>rgb.match(/\\d+/g).map(x=>{
          const v=Number(x)/255;
          return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
        }).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
        const values=[...probe.querySelectorAll('.tech-status')].map(e=>{
          const css=getComputedStyle(e), levels=[luminance(css.color),luminance(css.backgroundColor)].sort((a,b)=>b-a);
          return (levels[0]+.05)/(levels[1]+.05);
        });
        probe.remove();card._config=c;return values;};
    }""")
    for style in ("classic", "minimal", "technical"):
        for dark in (False, True):
            assert min(page.evaluate("iconSamples", {"style": style, "dark": dark})) >= 3
    assert not errors, errors
    page.close()
    print("OK: P1-01/02/03, mappings siblings, P2-04/05/06; emitted YAML, reopening and rendered resolution.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", type=Path, default=Path("/usr/bin/chromium"))
    options = parser.parse_args()
    with sync_playwright() as pw, pw.chromium.launch(executable_path=options.chromium) as browser:
        print(browser.version)
        run(browser)
