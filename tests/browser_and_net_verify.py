"""
CEM Fight — Combat Engine 3.0 Real Browser (Headless Edge CDP), Mobile Multi-Touch,
WebGL Performance Benchmark (iPhone Landscape 844x390), Online Sync/Disconnect Recovery,
and After-Refactor Screenshot Verification Suite.
"""

import asyncio
import base64
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
import aiohttp

REPO = Path(__file__).resolve().parents[1]
ARTIFACT_DIR = Path(r"C:\Users\a2132\.gemini\antigravity\brain\febed544-0bd7-4b2c-bc5f-1366546eb603")
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
PY = sys.executable


async def cdp_session(ws_url):
    session = aiohttp.ClientSession()
    ws = await session.ws_connect(ws_url, max_msg_size=50 * 1024 * 1024)
    msg_id = 0

    async def send(method, params=None):
        nonlocal msg_id
        msg_id += 1
        cur = msg_id
        await ws.send_json({"id": cur, "method": method, "params": params or {}})
        while True:
            msg = await ws.receive()
            if msg.type == aiohttp.WSMsgType.TEXT:
                data = json.loads(msg.data)
                if data.get("id") == cur:
                    if "error" in data:
                        raise RuntimeError(data["error"])
                    return data.get("result", {})
            else:
                raise RuntimeError(f"WS closed: {msg}")

    return session, ws, send


async def recv_ws_match(client, pred, timeout_s=15.0):
    async with asyncio.timeout(timeout_s):
        while True:
            ev = await client.receive_json()
            if pred(ev):
                return ev


async def verify_online_sync_and_reconnect(base_url: str):
    """Scenario 9: Online room sync, guard/attack/KO, AND mid-match disconnect + rejoin token recovery."""
    async with aiohttp.ClientSession(trust_env=True) as http:
        # 1. Verify /health and /duel/data/animations/xiang.json
        async with http.get(base_url + "/health") as r:
            assert (await r.json()) == {"ok": True}
        async with http.get(base_url + "/duel/data/animations/xiang.json") as r:
            assert r.status == 200
            desc = await r.json()
            assert len(desc["states"]) >= 31

        # 2. Mid-match disconnect & rejoin recovery
        ws1 = await http.ws_connect(base_url + "/duel/ws")
        ws2 = await http.ws_connect(base_url + "/duel/ws")
        try:
            await ws1.send_json({"type": "create", "character": "xiang", "stage": "plum"})
            r1 = await recv_ws_match(ws1, lambda e: e["type"] == "room")
            code = r1["code"]
            assert re.fullmatch(r"[0-9]{4}", code)

            await ws2.send_json({"type": "join", "character": "fu", "code": code})
            r2 = await recv_ws_match(ws2, lambda e: e["type"] == "room")
            token2 = r2["token"]
            assert token2

            st0 = await recv_ws_match(ws1, lambda e: e["type"] == "state")
            assert len(st0["fighters"]) == 2

            # Abruptly drop ws2 mid-match (no explicit 'leave'!)
            await ws2.close()
            reconn_notice = await recv_ws_match(ws1, lambda e: e["type"] == "reconnecting")
            assert reconn_notice["slot"] == 1

            # Reconnect within grace window using rejoin token
            ws2_re = await http.ws_connect(base_url + "/duel/ws")
            try:
                await ws2_re.send_json({"type": "rejoin", "code": code, "token": token2})
                rejoined = await recv_ws_match(ws2_re, lambda e: e["type"] == "room")
                assert rejoined.get("rejoined") is True
                assert rejoined["slot"] == 1

                # Confirm live 60Hz state snapshots resume for both peers!
                await ws1.send_json({"type": "input", "x": 1, "y": 0, "attack": True})
                st_after = await recv_ws_match(ws2_re, lambda e: e["type"] == "state")
                assert st_after["fighters"][0]["character"] == "xiang"

                # Clean explicit leave
                await ws2_re.send_json({"type": "leave"})
                await recv_ws_match(ws1, lambda e: e["type"] == "left")
            finally:
                await ws2_re.close()
        finally:
            await ws1.close()
            if not ws2.closed:
                await ws2.close()
    print("[PASS] Scenario 9: Online room sync, JSON descriptor serving & mid-match disconnect/rejoin recovery")


async def eval_js(send, expr: str):
    res = await send("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": True})
    if "exceptionDetails" in res:
        raise RuntimeError(f"JS Exception: {res['exceptionDetails']}")
    return res.get("result", {}).get("value")


async def run_all():
    port = 18779
    base_url = f"http://127.0.0.1:{port}"
    env = os.environ.copy()
    env["PORT"] = str(port)
    env["CEM_TEST_URL"] = base_url

    srv = subprocess.Popen(
        [PY, str(REPO / "deployment" / "server.py")],
        cwd=str(REPO),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    user_dir = ARTIFACT_DIR / "scratch" / "edge_verify_engine3"
    user_dir.mkdir(parents=True, exist_ok=True)
    edge = subprocess.Popen(
        [
            EDGE,
            "--headless=new",
            "--hide-scrollbars",
            "--mute-audio",
            "--enable-precise-memory-info",
            "--remote-debugging-port=19233",
            f"--user-data-dir={user_dir}",
            "--window-size=1280,720",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        await asyncio.sleep(1.8)
        # 1. Run existing duel_smoke.py + new reconnect recovery test
        smoke = subprocess.run([PY, str(REPO / "tests" / "duel_smoke.py")], cwd=str(REPO), env=env, capture_output=True, text=True)
        assert smoke.returncode == 0, f"duel_smoke failed: {smoke.stdout} {smoke.stderr}"
        print("[PASS] Legacy duel_smoke.py:", smoke.stdout.strip())

        await verify_online_sync_and_reconnect(base_url)

        # 2. Connect CDP to Headless Edge
        async with aiohttp.ClientSession() as http:
            tabs = []
            for _ in range(25):
                try:
                    async with http.get("http://127.0.0.1:19233/json") as r:
                        tabs = await r.json()
                        if tabs:
                            break
                except Exception:
                    await asyncio.sleep(0.25)
            ws_url = [t for t in tabs if t.get("type") == "page"][0]["webSocketDebuggerUrl"]

        session, ws, send = await cdp_session(ws_url)
        try:
            await send("Page.enable")
            await send("Runtime.enable")

            # --- A. Capture 1280x720 Desktop "After" Screenshots ---
            await send("Emulation.setDeviceMetricsOverride", {
                "width": 1280, "height": 720, "deviceScaleFactor": 1, "mobile": False
            })

            await send("Page.navigate", {"url": f"{base_url}/training/?p1=xiang&p2=fu"})
            await asyncio.sleep(1.6)
            shot = await send("Page.captureScreenshot", {"format": "png"})
            (ARTIFACT_DIR / "after_training_xiang.png").write_bytes(base64.b64decode(shot["data"]))

            # Trigger R03 Xiang Skill 1 (穿斬) right on active release frame!
            await eval_js(send, """
                (() => {
                    const {game, effects} = window.__cemEngine3;
                    game.players[1].x = game.players[0].x + 95;
                    const btn = document.querySelector('[data-action="skill1"]');
                    btn.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 1, bubbles: true}));
                    setTimeout(() => btn.dispatchEvent(new PointerEvent('pointerup', {pointerId: 1, bubbles: true})), 35);
                })()
            """)
            await asyncio.sleep(0.16)
            shot = await send("Page.captureScreenshot", {"format": "png"})
            (ARTIFACT_DIR / "after_xiang_skill1.png").write_bytes(base64.b64decode(shot["data"]))

            # Enable Debug Overlay and capture screenshot!
            await eval_js(send, """
                (() => {
                    const dbg = document.getElementById('debug');
                    dbg.checked = true;
                    dbg.dispatchEvent(new Event('change'));
                    const btn = document.querySelector('[data-action="awaken"]');
                    btn.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 2, bubbles: true}));
                    setTimeout(() => btn.dispatchEvent(new PointerEvent('pointerup', {pointerId: 2, bubbles: true})), 35);
                })()
            """)
            await asyncio.sleep(0.22)
            shot = await send("Page.captureScreenshot", {"format": "png"})
            (ARTIFACT_DIR / "after_debug_overlay.png").write_bytes(base64.b64decode(shot["data"]))

            # Verify Camera Shake toggle works!
            shake_check = await eval_js(send, """
                (() => {
                    const shake = document.getElementById('shake');
                    shake.checked = false;
                    shake.dispatchEvent(new Event('change'));
                    const {effects} = window.__cemEngine3;
                    effects.add([{kind: 'hit', x: 400, y: 370, z: 60, amount: 30, power: 7, id: 'fu'}]);
                    return {enabled: effects.shakeEnabled, shakeVal: effects.shake};
                })()
            """)
            assert shake_check["enabled"] is False and shake_check["shakeVal"] == 0, f"Shake toggle failed: {shake_check}"
            print("[PASS] Camera Shake off-toggle verified (shake=0 when unchecked)")

            # Capture Solo Campaign (unified 60Hz Engine 3.0!)
            await send("Page.navigate", {"url": f"{base_url}/solo/"})
            await asyncio.sleep(1.2)
            await eval_js(send, """
                (() => {
                    const sel = document.getElementById('fighter');
                    sel.value = 'xiang';
                    document.getElementById('campaign-confirm').click();
                    document.getElementById('create').click();
                    document.getElementById('talk-skip').click();
                })()
            """)
            await asyncio.sleep(1.4)
            await eval_js(send, """
                (() => {
                    const btn = document.querySelector('[data-action="skill2"]');
                    btn.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 3, bubbles: true}));
                    setTimeout(() => btn.dispatchEvent(new PointerEvent('pointerup', {pointerId: 3, bubbles: true})), 35);
                })()
            """)
            await asyncio.sleep(0.18)
            shot = await send("Page.captureScreenshot", {"format": "png"})
            (ARTIFACT_DIR / "after_solo_combat.png").write_bytes(base64.b64decode(shot["data"]))

            # --- B. Scenario 8: iPhone Landscape (844x390, DPR 2) Multi-Touch + PointerCancel Test ---
            await send("Emulation.setDeviceMetricsOverride", {
                "width": 844, "height": 390, "deviceScaleFactor": 2, "mobile": True
            })
            await send("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})
            await send("Page.navigate", {"url": f"{base_url}/training/?p1=xiang&p2=fu"})
            await asyncio.sleep(1.5)

            multitouch_result = await eval_js(send, """
                new Promise(resolve => {
                    const stick = document.getElementById('stick');
                    const zone = stick.parentElement;
                    const atkBtn = document.querySelector('[data-action="attack"]');
                    const jumpBtn = document.querySelector('[data-action="jump"]');
                    const s1Btn = document.querySelector('[data-action="skill1"]');
                    const sr = stick.getBoundingClientRect();
                    const cx = sr.left + sr.width / 2, cy = sr.top + sr.height / 2;

                    const {game, input} = window.__cemEngine3;
                    const startX = game.players[0].x;

                    // Finger 1 (left thumb): hold & drag joystick right
                    stick.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 11, clientX: cx, clientY: cy, bubbles: true}));
                    zone.dispatchEvent(new PointerEvent('pointermove', {pointerId: 11, clientX: cx + 48, clientY: cy, bubbles: true}));

                    // Finger 2 & 3 (right thumb/index): simultaneous jump + attack while Finger 1 still holds stick!
                    setTimeout(() => {
                        jumpBtn.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 22, clientX: 700, clientY: 300, bubbles: true}));
                        jumpBtn.dispatchEvent(new PointerEvent('pointerup', {pointerId: 22, bubbles: true}));
                    }, 90);
                    setTimeout(() => {
                        atkBtn.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 33, clientX: 760, clientY: 340, bubbles: true}));
                        atkBtn.dispatchEvent(new PointerEvent('pointerup', {pointerId: 33, bubbles: true}));
                    }, 170);

                    setTimeout(() => {
                        const movedRight = game.players[0].x > startX + 18;
                        const jumpedAir = game.players[0].z > 10 || game.players[0].state === 'AirAttack';
                        // Simulate OS pointercancel interruption on Finger 1 & Skill1!
                        s1Btn.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 44, bubbles: true}));
                        zone.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 11, bubbles: true}));
                        s1Btn.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 44, bubbles: true}));
                        const cleanAxis = input.axis.x === 0 && input.axis.y === 0 && input.buttons.size === 0;
                        resolve({movedRight, jumpedAir, cleanAxis, endX: game.players[0].x, z: game.players[0].z, state: game.players[0].state});
                    }, 280);
                })
            """)
            assert multitouch_result["movedRight"] and multitouch_result["jumpedAir"] and multitouch_result["cleanAxis"], f"Multi-touch failed: {multitouch_result}"
            print("[PASS] Scenario 8: iPhone Landscape simultaneous multi-touch & pointercancel cleanup:", multitouch_result)

            # --- C. Real Browser 4-Player Simultaneous Combat Performance & Memory Benchmark ---
            await send("Page.navigate", {"url": f"{base_url}/alpha/"})
            await asyncio.sleep(1.2)
            # Launch 4-player Free-For-All on NTHU Lawn
            await eval_js(send, """
                (() => {
                    document.querySelector('[data-mode="free"]').click();
                    document.getElementById('select-map').click();
                    document.querySelector('[data-map="lawn"]').click();
                })()
            """)
            await asyncio.sleep(1.5)
            shot = await send("Page.captureScreenshot", {"format": "png"})
            (ARTIFACT_DIR / "after_alpha_4p.png").write_bytes(base64.b64decode(shot["data"]))

            perf_report = {}
            for tier_name, tier_val in [("High (2.0)", 2.0), ("Medium (1.4)", 1.4), ("Low (1.0)", 1.0)]:
                metrics = await eval_js(send, f"""
                    new Promise(resolve => {{
                        const {{game, camera, effects}} = window.__cemEngine3;
                        game.freeHealth = true;
                        camera.setQuality({tier_val});
                        const deltas = [];
                        const workTimes = [];
                        let last = performance.now();
                        const heapStart = performance.memory ? performance.memory.usedJSHeapSize : 0;
                        let frames = 0;

                        function measure(now) {{
                            const dt = now - last;
                            last = now;
                            if (frames > 5) deltas.push(dt);
                            // Trigger continuous 4P skill casts every 30 frames to stress GPU + VFX!
                            if (frames % 30 === 0) {{
                                for (const p of game.players) {{
                                    p.energy = p.maxEnergy;
                                    p.cooldown.skill1 = 0;
                                    p.queued.set('skill1', 8);
                                }}
                            }}
                            const t0 = performance.now();
                            camera.draw(game, game.players, 0.5, 1 / 60, null, effects);
                            if (frames > 5) workTimes.push(performance.now() - t0);

                            if (++frames < 155) {{
                                requestAnimationFrame(measure);
                            }} else {{
                                deltas.sort((a, b) => a - b);
                                workTimes.sort((a, b) => a - b);
                                const avgMs = deltas.reduce((s, v) => s + v, 0) / deltas.length;
                                const p95Ms = deltas[Math.floor(deltas.length * 0.95)];
                                const avgWorkMs = workTimes.reduce((s, v) => s + v, 0) / workTimes.length;
                                const p95WorkMs = workTimes[Math.floor(workTimes.length * 0.95)];
                                const heapEnd = performance.memory ? performance.memory.usedJSHeapSize : 0;
                                resolve({{
                                    renderer: document.getElementById('canvas').dataset.renderer,
                                    batches: Number(document.getElementById('canvas').dataset.batches || 0),
                                    canvasSize: [document.getElementById('canvas').width, document.getElementById('canvas').height],
                                    avgWorkMs: Number(avgWorkMs.toFixed(2)),
                                    p95WorkMs: Number(p95WorkMs.toFixed(2)),
                                    avgRafMs: Number(avgMs.toFixed(2)),
                                    p95RafMs: Number(p95Ms.toFixed(2)),
                                    activeVfx: effects.activeCount,
                                    heapStartMB: Number((heapStart / 1048576).toFixed(2)),
                                    heapEndMB: Number((heapEnd / 1048576).toFixed(2))
                                }});
                            }}
                        }}
                        requestAnimationFrame(measure);
                    }})
                """)
                perf_report[tier_name] = metrics
                print(f"[PERF] iPhone 844x390 4P FFA {tier_name}: {metrics}")

            (ARTIFACT_DIR / "scratch" / "perf_results.json").write_text(
                json.dumps({"multitouch": multitouch_result, "perf": perf_report}, indent=2, ensure_ascii=False),
                encoding="utf-8"
            )
        finally:
            await ws.close()
            await session.close()
    finally:
        edge.terminate()
        srv.terminate()


if __name__ == "__main__":
    asyncio.run(run_all())
