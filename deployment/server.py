"""CEM Lab room-code duel. Server owns movement, hit tests and match results."""
import asyncio
import json
import math
import os
import secrets
import time
from pathlib import Path

from aiohttp import WSMsgType, web

PROJECT = Path(__file__).resolve().parents[1]
PROFILES = {p["id"]: p for p in json.loads((PROJECT / "data/characters.json").read_text())}
ROOMS = {}
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
STEP = 1 / 30


class Fighter:
    def __init__(self, socket, character, slot):
        self.socket = socket
        self.character = character
        self.x = 310 if slot == 0 else 650
        self.y = 366
        self.face = 1 if slot == 0 else -1
        self.hp = 100
        self.dx = self.dy = 0
        self.guard = self.attack = False
        self.action_until = self.next_attack = self.input_until = 0
        self.last_input = 0

    def state(self, now):
        return dict(character=self.character, x=round(self.x), y=round(self.y),
                    facing=self.face, hp=self.hp, guard=self.guard,
                    attack=self.action_until > now)


class Room:
    def __init__(self, code):
        self.code = code
        self.players = []
        self.started = False
        self.winner = None
        self.deadline = time.monotonic() + 600

    def step(self, now):
        if not self.started or self.winner is not None:
            return
        for fighter in self.players:
            if now >= fighter.input_until:
                fighter.dx = fighter.dy = 0
                fighter.guard = fighter.attack = False
            speed = 100 if fighter.guard else 260
            fighter.x = min(905, max(55, fighter.x + fighter.dx * speed * STEP))
            fighter.y = min(455, max(280, fighter.y + fighter.dy * speed * 0.66 * STEP))
        first, second = self.players
        if abs(first.x - second.x) > 2:
            first.face = 1 if second.x > first.x else -1
            second.face = -first.face
        damage = [0, 0]
        for slot, fighter in enumerate(self.players):
            if fighter.attack and not fighter.guard and now >= fighter.next_attack:
                fighter.next_attack = now + 0.43
                fighter.action_until = now + 0.21
                opponent = self.players[1 - slot]
                if abs(fighter.x - opponent.x) <= 130 and abs(fighter.y - opponent.y) <= 43:
                    damage[1 - slot] = 4 if opponent.guard else 17
        for player, amount in zip(self.players, damage):
            player.hp = max(0, player.hp - amount)
        if min(first.hp, second.hp) == 0 or now >= self.deadline:
            self.winner = -1 if first.hp == second.hp else int(second.hp > first.hp)

    async def publish(self, now):
        if not self.started or len(self.players) != 2:
            return
        state = dict(type="state", fighters=[p.state(now) for p in self.players],
                     left=max(0, math.ceil(self.deadline - now)), winner=self.winner)
        for player in tuple(self.players):
            try:
                await asyncio.wait_for(player.socket.send_json(state), 0.12)
            except (ConnectionError, TimeoutError):
                await player.socket.close()


async def simulate(app):
    while True:
        start = time.monotonic()
        for code, room in tuple(ROOMS.items()):
            if start > room.deadline + 60:
                ROOMS.pop(code, None)
                for player in room.players:
                    await player.socket.close()
                continue
            room.step(start)
        await asyncio.gather(*(room.publish(start) for room in tuple(ROOMS.values())))
        await asyncio.sleep(max(0, STEP - (time.monotonic() - start)))


async def engine(app):
    task = asyncio.create_task(simulate(app))
    yield
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)


async def socket_handler(request):
    ws = web.WebSocketResponse(max_msg_size=1024, heartbeat=25)
    await ws.prepare(request)
    room = player = None
    try:
        async for msg in ws:
            if msg.type != WSMsgType.TEXT:
                continue
            try:
                data = json.loads(msg.data)
                if not isinstance(data, dict):
                    continue
                if player is None:
                    kind = data.get("type")
                    character = data.get("character")
                    if not isinstance(character, str) or character not in PROFILES:
                        raise ValueError("請先選擇角色")
                    if kind == "create":
                        if len(ROOMS) >= 64:
                            raise ValueError("房間已滿，請稍後再試")
                        code = "".join(secrets.choice(ALPHABET) for _ in range(6))
                        while code in ROOMS:
                            code = "".join(secrets.choice(ALPHABET) for _ in range(6))
                        room = ROOMS[code] = Room(code)
                    elif kind == "join":
                        code = str(data.get("code", "")).upper().strip()
                        room = ROOMS.get(code)
                        if room is None or room.started:
                            room = None
                            raise ValueError("房間不存在或已開戰")
                    else:
                        raise ValueError("請建立或加入房間")
                    slot = len(room.players)
                    player = Fighter(ws, character, slot)
                    room.players.append(player)
                    if slot == 1:
                        room.started = True
                        room.deadline = time.monotonic() + 90
                    await ws.send_json(dict(type="room", code=room.code, slot=slot))
                elif data.get("type") == "input":
                    now = time.monotonic()
                    if now - player.last_input < 0.012:
                        continue
                    dx, dy = data.get("x", 0), data.get("y", 0)
                    if any(type(v) not in (int, float) or not -1 <= v <= 1 for v in (dx, dy)):
                        continue
                    magnitude = max(1, math.hypot(dx, dy))
                    player.dx, player.dy = dx / magnitude, dy / magnitude
                    player.guard = data.get("guard") is True
                    player.attack = data.get("attack") is True
                    player.last_input, player.input_until = now, now + 0.25
            except (ValueError, TypeError) as exc:
                await ws.send_json(dict(type="error", message=str(exc) if player is None else "輸入錯誤"))
    finally:
        if room is not None and player is not None:
            room.players.remove(player)
            ROOMS.pop(room.code, None)
            for peer in tuple(room.players):
                await peer.socket.send_json({"type": "left"})
                await peer.socket.close()
    return ws


def application():
    app = web.Application()
    app.cleanup_ctx.append(engine)
    async def health(_):
        return web.json_response({"ok": True})

    app.router.add_get("/health", health)
    app.router.add_get("/duel/ws", socket_handler)
    async def duel_page(_):
        page = (PROJECT / "deployment/duel/index.html").read_text()
        if not (static / "character-template-r09/index.html").is_file():
            page = page.replace('<a href="/character-template-r09/">角色模板</a>', "")
        return web.Response(text=page, content_type="text/html")

    app.router.add_get("/duel/", duel_page)
    async def characters(_):
        return web.json_response(list(PROFILES.values()))

    app.router.add_get("/duel/characters", characters)
    app.router.add_static("/duel/ui/", PROJECT / "deployment/duel")
    app.router.add_static("/duel/art/", PROJECT / "assets")
    static = Path(os.getenv("CEM_WEB_ROOT", PROJECT / "build")).resolve()

    async def serve(request):
        candidate = (static / request.match_info["path"]).resolve()
        if not candidate.is_relative_to(static):
            raise web.HTTPNotFound()
        if candidate.is_dir():
            candidate /= "index.html"
        if candidate.is_file():
            return web.FileResponse(candidate)
        if not request.match_info["path"] or candidate == static / "index.html":
            raise web.HTTPFound("/duel/")
        raise web.HTTPNotFound()

    app.router.add_get("/{path:.*}", serve)
    return app


if __name__ == "__main__":
    web.run_app(application(), host="0.0.0.0", port=int(os.getenv("PORT", "3000")))
