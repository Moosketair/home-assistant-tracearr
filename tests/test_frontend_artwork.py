"""Artwork proxy regression tests without importing Home Assistant."""
import ast
import asyncio
from contextlib import asynccontextmanager
from hashlib import sha1, sha256
import logging
from pathlib import Path
import re
from types import SimpleNamespace
from urllib.parse import SplitResult, unquote_plus, urlsplit

import pytest
from aiohttp import ClientError, ClientSession, ClientTimeout, web
from aiohttp.test_utils import TestServer
from yarl import URL


SOURCE = Path(__file__).resolve().parents[1] / "custom_components/tracearr_ha/frontend.py"


def load_artwork_module(*, timeout=asyncio.timeout):
    module = ast.parse(SOURCE.read_text())
    nodes = [n for n in module.body if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))
             and n.name != "async_register_frontend"]
    namespace = {
        "HomeAssistantView": object,
        "KEY_HASS": "hass",
        "DOMAIN": "tracearr_ha",
        "urlsplit": urlsplit,
        "unquote_plus": unquote_plus,
        "URL": URL,
        "SplitResult": SplitResult,
        "re": re,
        "asyncio": SimpleNamespace(timeout=timeout),
        "asynccontextmanager": asynccontextmanager,
        "sha256": sha256,
        "sha1": sha1,
        "web": web,
        "ClientError": ClientError,
        "ClientTimeout": ClientTimeout,
        "_LOGGER": logging.getLogger(__name__),
        "MAX_ARTWORK_BYTES": 8_000_000,
    }
    exec(compile(ast.fix_missing_locations(ast.Module(body=nodes, type_ignores=[])), str(SOURCE), "exec"), namespace)
    return SimpleNamespace(**namespace)


def load_artwork_view():
    return load_artwork_module().TracearrArtworkView


def test_artwork_proxy_uses_image_accept_and_accepts_octet_stream():
    async def scenario():
        seen = []
        png = b"\x89PNG\r\n\x1a\n" + b"test image bytes"

        async def image(request):
            seen.append((request.headers.get("Accept"), request.headers.get("Authorization")))
            return web.Response(body=png, content_type="application/octet-stream")

        app = web.Application()
        app.router.add_get("/api/v1/images/proxy", image)
        runner = web.AppRunner(app)
        await runner.setup()
        site = web.TCPSite(runner, "127.0.0.1", 0)
        await site.start()
        port = site._server.sockets[0].getsockname()[1]
        try:
            async with ClientSession() as session:
                base = f"http://127.0.0.1:{port}"
                client = SimpleNamespace(base_url=base, session=session,
                    headers={"Authorization": "Bearer test", "Accept": "application/json"})
                coord = SimpleNamespace(client=client,
                    streams={"s": {"poster_url": f"{base}/api/v1/images/proxy?key=abc"}})
                hass = SimpleNamespace(data={"tracearr_ha": {"e": coord}})
                req = SimpleNamespace(app={"hass": hass}, query={})
                view = load_artwork_view()()
                response = await view.get(req, "e", "s", "poster")
                assert response.status == 200
                assert response.content_type == "image/png"
                assert response.body == png
                assert seen == [("image/avif,image/webp,image/*,*/*;q=0.8", "Bearer test")]
                # Reject an arbitrary external URL even if the stream references it.
                coord.streams["s"]["poster_url"] = "https://example.org/api/v1/images/proxy"
                assert (await view.get(req, "e", "s", "poster")).status == 404
                assert len(seen) == 1
        finally:
            await runner.cleanup()

    asyncio.run(scenario())


PROXY = "/api/v1/images/proxy"
VERSION = sha1(b"/Items/1/Images/Primary?tag=a%2Fb").hexdigest()[:8]
PORTRAIT = ("server=00000000-0000-4000-8000-000000000001&url=%2fItems%2f1%2fImages%2fPrimary%3Ftag%3Da%252Fb"
            f"&width=360&extra=a%20b%2B%7e&height=540&fallback=poster&v={VERSION}&extra=2")
SQUARE = PORTRAIT.replace("&height=540&", "&height=360&")
PNG = b"\x89PNG\r\n\x1a\n"


@asynccontextmanager
async def music_proxy(image, uri=f"{PROXY}?{PORTRAIT}", *, timeout=asyncio.timeout):
    app = web.Application()
    app.router.add_get(PROXY, image)
    async with TestServer(app) as server, ClientSession() as session:
        client = SimpleNamespace(base_url=str(server.make_url("")).rstrip("/"),
                                 session=session, headers={"Authorization": "Bearer test"})
        row = {"poster_url": uri, "media_type": "track"}
        coord = SimpleNamespace(client=client, streams={"s": row})
        module = load_artwork_module(timeout=timeout)
        view = module.TracearrArtworkView()

        async def get(rev=None, kind="poster"):
            req = SimpleNamespace(app={"hass": SimpleNamespace(data={"tracearr_ha": {"e": coord}})},
                                  query={} if rev is None else {"rev": rev})
            return await view.get(req, "e", "s", kind)

        yield module.poster_revision, get, row, client.base_url


def test_square_music_preserves_raw_query_and_bumps_only_portrait_track_revision():
    async def scenario():
        seen = []

        async def image(request):
            seen.append(request.raw_path)
            assert request.headers["Authorization"] == "Bearer test"
            return web.Response(body=PNG + request.query["height"].encode(), content_type="image/png")

        async with music_proxy(image) as (revision, get, row, base):
            row["poster_url"] = base + row["poster_url"]
            uri = row["poster_url"]
            unsigned = await get()
            assert unsigned.body == PNG + b"360"
            assert unsigned.headers["Cache-Control"] == "no-store"
            seen.clear()
            legacy = sha256(uri.encode()).hexdigest()
            square = revision(row, base)
            assert square != legacy
            old = await get(legacy)
            assert old.status == 404
            assert old.headers["Cache-Control"] == "no-store"
            assert not seen
            response = await get(square)
            assert response.body == PNG + b"360"
            assert response.headers["Cache-Control"] == "private, max-age=60"
            assert seen == [f"{PROXY}?{SQUARE}"]
            assert row["poster_url"] == uri
            row["poster_url"] = uri.replace("&height=540&", "&height=360&")
            assert revision(row, base) == sha256(row["poster_url"].encode()).hexdigest()
            assert (await get(square)).status == 404
            assert (await get(revision(row, base))).body == PNG + b"360"

            for media_type in ("movie", "episode", "movie", "track"):
                row.update(media_type=media_type, poster_url=uri)
                response = await get(revision(row, base))
                assert response.body == PNG + (b"360" if media_type == "track" else b"540")
                if media_type != "track":
                    assert (await get(square)).status == 404

    asyncio.run(scenario())


@pytest.mark.parametrize(("uri", "status", "height"), [
    (f"{PROXY}?{SQUARE}", 200, "360"),
    (f"{PROXY}?width=360", 200, None),
    (f"{PROXY}?height=540", 200, "540"),
    (f"{PROXY}?{PORTRAIT.split('&v=', 1)[0]}", 200, "540"),
    (f"{PROXY}?{PORTRAIT.replace('width=360', 'width=300')}", 200, "540"),
    (f"{PROXY}?{PORTRAIT}&%68eight=360", 200, "540"),
    (f"{PROXY}?{PORTRAIT}&v=abcdef01", 200, "540"),
    (f"{PROXY}?{PORTRAIT.replace(VERSION, 'no-version')}", 200, "540"),
    (f"{PROXY}?{PORTRAIT.replace(VERSION, '00000000')}", 200, "540"),
    (f"https://example.invalid{PROXY}?{PORTRAIT}", 404, None),
    (f"/unexpected?{PORTRAIT}", 404, None),
])
def test_square_music_leaves_other_references_alone(uri, status, height):
    async def scenario():
        seen = []

        async def image(request):
            seen.append(request.query.get("height"))
            return web.Response(body=PNG, content_type="image/png")

        async with music_proxy(image, uri) as (revision, get, row, base):
            assert revision(row, base) == sha256(uri.encode()).hexdigest()
            assert (await get(revision(row, base))).status == status
            assert seen == ([height] if status == 200 else [])
            if status == 200:
                # A track avatar never takes the square poster path.
                row["user_avatar_url"] = f"{PROXY}?{PORTRAIT}"
                assert (await get(kind="avatar")).status == 200
                assert seen[-1] == "540"

    asyncio.run(scenario())


@pytest.mark.parametrize(("status", "code", "calls"), [
    (400, 200, ["360", "540"]),
    (401, 404, ["360"]),
    (403, 404, ["360"]),
    (404, 404, ["360"]),
    (429, 404, ["360"]),
    (500, 502, ["360"]),
])
def test_square_music_only_falls_back_on_http_400(status, code, calls):
    async def scenario():
        seen = []

        async def image(request):
            seen.append(request.query["height"])
            if seen[-1] == "360":
                return web.Response(status=status)
            return web.Response(body=PNG + b"portrait", content_type="image/png")

        async with music_proxy(image) as (revision, get, row, base):
            response = await get(revision(row, base))
            assert response.status == code
            assert seen == calls
            if status == 400:
                assert response.body == PNG + b"portrait"
                assert response.headers["Cache-Control"] == "no-store"

    asyncio.run(scenario())


@pytest.mark.parametrize("during_fallback", [False, True])
def test_square_music_drops_obsolete_requests_before_retry_and_after_body(during_fallback):
    async def scenario():
        entered, release = asyncio.Event(), asyncio.Event()
        seen = []

        async def image(request):
            height = request.query["height"]
            seen.append(height)
            if height == "360":
                if not during_fallback:
                    entered.set()
                    await release.wait()
                return web.Response(status=400)
            response = web.StreamResponse(headers={"Content-Type": "image/png"})
            await response.prepare(request)
            await response.write(PNG)
            if during_fallback:
                entered.set()
                await release.wait()
            await response.write_eof(b"portrait")
            return response

        async with music_proxy(image) as (revision, get, row, base):
            old_revision = revision(row, base)
            async with asyncio.TaskGroup() as tasks:
                pending = tasks.create_task(get(old_revision))
                try:
                    await asyncio.wait_for(entered.wait(), timeout=2)
                    row["poster_url"] += "&changed=1"
                finally:
                    release.set()
            assert pending.result().status == 404
            assert pending.result().headers["Cache-Control"] == "no-store"
            assert seen == (["360", "540"] if during_fallback else ["360"])
            assert revision(row, base) != old_revision

    asyncio.run(scenario())


def test_square_music_deadline_covers_both_attempts_and_the_fallback_body():
    async def scenario():
        entered, release = asyncio.Event(), asyncio.Event()
        scopes = []
        seen = []

        def timeout(seconds):
            assert seconds == 20
            scope = asyncio.timeout(seconds)
            scopes.append(scope)
            return scope

        async def image(request):
            height = request.query["height"]
            seen.append(height)
            assert len(scopes) == 1
            if height == "360":
                return web.Response(status=400)
            response = web.StreamResponse(headers={"Content-Type": "image/png"})
            await response.prepare(request)
            await response.write(PNG)
            entered.set()
            await release.wait()
            return response

        async with music_proxy(image, timeout=timeout) as (revision, get, row, base):
            async with asyncio.TaskGroup() as tasks:
                pending = tasks.create_task(get(revision(row, base)))
                try:
                    await asyncio.wait_for(entered.wait(), timeout=2)
                    # Expire the original scope while the second response body is incomplete.
                    scopes[0].reschedule(asyncio.get_running_loop().time())
                    response = await asyncio.wait_for(pending, timeout=2)
                finally:
                    release.set()
            assert seen == ["360", "540"]
            assert response.status == 502
            assert response.body is None

    asyncio.run(scenario())


def test_artwork_proxy_rejects_non_images():
    async def scenario():
        async def bad_image(request):
            return web.Response(body=b"<html>not an image</html>", content_type="application/octet-stream")

        app = web.Application()
        app.router.add_get("/api/v1/images/proxy", bad_image)
        runner = web.AppRunner(app)
        await runner.setup()
        site = web.TCPSite(runner, "127.0.0.1", 0)
        await site.start()
        port = site._server.sockets[0].getsockname()[1]
        try:
            async with ClientSession() as session:
                base = f"http://127.0.0.1:{port}"
                client = SimpleNamespace(base_url=base, session=session, headers={})
                coord = SimpleNamespace(client=client, streams={"s":{"poster_url":"/api/v1/images/proxy"}})
                req = SimpleNamespace(app={"hass": SimpleNamespace(data={"tracearr_ha":{"e":coord}})}, query={})
                assert (await load_artwork_view()().get(req,"e","s","poster")).status == 415
        finally:
            await runner.cleanup()

    asyncio.run(scenario())
