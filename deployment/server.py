"""CEM Lab room-code duel & solo campaign. Server owns movement, combat and match results."""
import asyncio
import json
import math
import os
import secrets
import time
from pathlib import Path

from aiohttp import WSMsgType, web

PROJECT = Path(__file__).resolve().parents[1]
PROFILES = {p["id"]: p for p in json.loads((PROJECT / "data/characters.json").read_text(encoding="utf-8"))}
ROOMS = {}
ROOM_CODE_DIGITS = 4
STEP = 1 / 30

# Character max HP (~2.2x boost for fuller, more tactical fights)
CHARACTER_HP = {
    "fu": 220,
    "xiang": 220,
    "sheng": 300,
    "qi": 210,
    "xuan": 225,
    "chi": 220,
    "min": 200,
    "wei": 195,
    "yun": 230,
}

# Six iconic National Tsing Hua University landmarks:
# (display_name, map_key, enemy_count, enemy_hp, enemy_damage, enemy_speed)
STAGES = (
    ("清華大草坪", "lawn", 2, 75, 8, 122),
    ("清華小吃部", "cafeteria", 3, 85, 10, 132),
    ("清華圖書館", "library", 3, 95, 11, 142),
    ("清大梅園", "plum", 4, 105, 12, 152),
    ("清大材料館前", "materials", 4, 118, 14, 162),
    ("台達館前面", "delta", 5, 130, 16, 172),
)
STAGE_KEYS = {s[1]: s[0] for s in STAGES}

SKILLS = {
    "skill1": dict(cost=22, cd=3.0, dmg=34, reach=180, yrange=56, lunge=72, duration=0.30, knock=46),
    "skill2": dict(cost=32, cd=5.0, dmg=48, reach=205, yrange=72, lunge=36, duration=0.36, knock=68),
    "awaken": dict(cost=50, cd=9.0, dmg=72, reach=255, yrange=95, lunge=24, duration=0.44, knock=96),
}


class Fighter:
    def __init__(self, socket, character, slot, max_hp=None):
        self.socket = socket
        self.character = character
        self.slot = slot
        self.x = 240.0 if slot == 0 else 700.0
        self.y = 370.0
        self.z = 0.0
        self.vz = 0.0
        self.face = 1 if slot == 0 else -1
        self.max_hp = max_hp if max_hp is not None else CHARACTER_HP.get(character, 220)
        self.hp = self.max_hp
        self.max_energy = 100.0
        self.energy = 100.0
        self.dx = self.dy = 0.0
        self.guard = self.attack = self.dash_req = self.jump_req = False
        self.skill_req = None
        self.active_skill = None
        self.action_until = self.next_attack = self.input_until = 0.0
        self.dash_until = self.next_dash = self.hit_until = 0.0
        self.dash_dir_x = self.dash_dir_y = 0.0
        self.cooldowns = {"skill1": 0.0, "skill2": 0.0, "awaken": 0.0}
        self.last_input = 0.0
        self.moving = False

    def state(self, now):
        return dict(
            character=self.character,
            x=round(self.x, 1),
            y=round(self.y, 1),
            z=round(self.z, 1),
            facing=self.face,
            hp=self.hp,
            maxHp=self.max_hp,
            energy=round(self.energy),
            maxEnergy=int(self.max_energy),
            guard=self.guard,
            attack=self.action_until > now,
            skill=self.active_skill if self.action_until > now else None,
            dash=self.dash_until > now,
            hit=self.hit_until > now,
            moving=self.moving,
            cooldowns={k: round(max(0.0, v - now), 1) for k, v in self.cooldowns.items()},
        )


class Room:
    def __init__(self, code, solo=False, stage_key="lawn"):
        self.code = code
        self.solo = solo
        self.stage = 0
        self.stage_key = stage_key if stage_key in STAGE_KEYS else "lawn"
        self.resume = 0.0
        self.players = []
        self.started = False
        self.winner = None
        self.deadline = time.monotonic() + 600

    def start_stage(self, now):
        player = self.players[0]
        player.x, player.y, player.z, player.vz = 220.0, 370.0, 0.0, 0.0
        player.face = 1
        player.next_attack = now + 0.9
        player.action_until = 0.0
        player.active_skill = None
        _, map_key, count, enemy_hp, _, _ = STAGES[self.stage]
        self.stage_key = map_key
        drones = []
        for i in range(count):
            drone = Fighter(None, "drone", i + 1, max_hp=enemy_hp)
            # Spread enemies across the right side with depth separation
            col = i % 2
            row = i // 2
            drone.x = min(890.0, 620.0 + col * 125.0 + row * 40.0)
            drone.y = min(448.0, max(292.0, 316.0 + (i * 42) % 130))
            drone.next_attack = now + 1.6 + i * 0.45
            drones.append(drone)
        self.players[1:] = drones
        self.deadline = now + 90
        self.resume = now + 1.0

    def _targets_for(self, slot):
        if self.solo:
            if slot == 0:
                return [p for p in self.players[1:] if p.hp > 0]
            return [self.players[0]] if self.players[0].hp > 0 else []
        return [p for i, p in enumerate(self.players) if i != slot and p.hp > 0]

    def step(self, now):
        if not self.started or self.winner is not None:
            return
        if now < self.resume:
            return

        # Solo AI for all living drones
        if self.solo:
            player = self.players[0]
            living = [p for p in self.players[1:] if p.hp > 0]
            for idx, drone in enumerate(living):
                # Give each drone a slight flanking target offset so they surround naturally
                flank_side = 1 if idx % 2 == 0 else -1
                flank_y = ((idx // 2) - 0.5) * 38.0
                target_x = player.x + flank_side * 96.0
                target_y = min(450.0, max(285.0, player.y + flank_y))
                dx = target_x - drone.x
                dy = target_y - drone.y
                drone.dx = math.copysign(1.0, dx) if abs(dx) > 26 else 0.0
                drone.dy = math.copysign(1.0, dy) if abs(dy) > 16 else 0.0
                dist_x = abs(player.x - drone.x)
                dist_y = abs(player.y - drone.y)
                drone.attack = dist_x <= 118 and dist_y <= 44
                drone.input_until = now + 1.0

        # Movement, jump, dash, energy regen
        for fighter in self.players:
            if fighter.hp <= 0:
                fighter.moving = False
                fighter.guard = fighter.attack = False
                continue
            if now >= fighter.input_until:
                fighter.dx = fighter.dy = 0.0
                fighter.guard = fighter.attack = fighter.dash_req = fighter.jump_req = False
                fighter.skill_req = None

            if fighter.socket is not None:
                fighter.energy = min(fighter.max_energy, fighter.energy + 6.5 * STEP)

            # Trigger jump
            if fighter.jump_req and fighter.z <= 0.01:
                fighter.vz = 470.0
                fighter.jump_req = False

            # Trigger dash
            if fighter.dash_req and now >= fighter.next_dash:
                fighter.dash_until = now + 0.22
                fighter.next_dash = now + 0.65
                fighter.dash_dir_x = fighter.dx if abs(fighter.dx) > 0.1 else float(fighter.face)
                fighter.dash_dir_y = fighter.dy * 0.55
                fighter.dash_req = False

            if fighter.dash_until > now:
                fighter.x = min(910.0, max(50.0, fighter.x + fighter.dash_dir_x * 540.0 * STEP))
                fighter.y = min(455.0, max(280.0, fighter.y + fighter.dash_dir_y * 320.0 * STEP))
                fighter.moving = True
            else:
                speed = STAGES[self.stage][5] if fighter.socket is None else (105.0 if fighter.guard else 275.0)
                fighter.x = min(910.0, max(50.0, fighter.x + fighter.dx * speed * STEP))
                fighter.y = min(455.0, max(280.0, fighter.y + fighter.dy * speed * 0.66 * STEP))
                fighter.moving = abs(fighter.dx) > 0.05 or abs(fighter.dy) > 0.05

            # Vertical physics
            if fighter.z > 0 or fighter.vz != 0:
                fighter.z += fighter.vz * STEP
                fighter.vz -= 1380.0 * STEP
                if fighter.z <= 0:
                    fighter.z = 0.0
                    fighter.vz = 0.0

        # Facing updates
        if self.solo:
            player = self.players[0]
            if abs(player.dx) > 0.12:
                player.face = 1 if player.dx > 0 else -1
            else:
                living = [p for p in self.players[1:] if p.hp > 0]
                if living:
                    nearest = min(living, key=lambda d: math.hypot(d.x - player.x, d.y - player.y))
                    if abs(nearest.x - player.x) > 4:
                        player.face = 1 if nearest.x > player.x else -1
            for drone in self.players[1:]:
                if drone.hp > 0 and abs(player.x - drone.x) > 3:
                    drone.face = 1 if player.x > drone.x else -1
        elif len(self.players) == 2:
            first, second = self.players
            if abs(first.x - second.x) > 2:
                first.face = 1 if second.x > first.x else -1
                second.face = -first.face

        # Combat: skills & normal attacks
        pending_damage = [0] * len(self.players)
        pending_knock = [0.0] * len(self.players)

        for slot, fighter in enumerate(self.players):
            if fighter.hp <= 0 or fighter.guard:
                continue
            targets = self._targets_for(slot)

            # Skill execution
            if fighter.socket is not None and fighter.skill_req in SKILLS:
                sk_name = fighter.skill_req
                sk = SKILLS[sk_name]
                if now >= fighter.cooldowns[sk_name] and fighter.energy >= sk["cost"] and now >= fighter.next_attack - 0.1:
                    fighter.energy -= sk["cost"]
                    fighter.cooldowns[sk_name] = now + sk["cd"]
                    fighter.next_attack = now + sk["duration"]
                    fighter.action_until = now + sk["duration"]
                    fighter.active_skill = sk_name
                    fighter.x = min(910.0, max(50.0, fighter.x + fighter.face * sk["lunge"]))
                    for opp in targets:
                        if opp.dash_until > now:
                            continue
                        dx = opp.x - fighter.x
                        in_front = (sk_name != "skill1") or (dx * fighter.face >= -45)
                        if in_front and abs(dx) <= sk["reach"] and abs(opp.y - fighter.y) <= sk["yrange"]:
                            opp_idx = self.players.index(opp)
                            dmg = max(2, sk["dmg"] // 4) if opp.guard else sk["dmg"]
                            pending_damage[opp_idx] += dmg
                            pending_knock[opp_idx] += math.copysign(sk["knock"], dx if abs(dx) > 1 else fighter.face)
                fighter.skill_req = None
                continue

            # Normal attack
            if fighter.attack and now >= fighter.next_attack:
                fighter.next_attack = now + (1.28 if fighter.socket is None else 0.36)
                fighter.action_until = now + 0.22
                fighter.active_skill = None
                if fighter.socket is not None:
                    fighter.x = min(910.0, max(50.0, fighter.x + fighter.face * 6.0))
                hit_any = False
                for opp in targets:
                    if opp.dash_until > now or (fighter.socket is None and opp.z > 48):
                        continue
                    if abs(fighter.x - opp.x) <= 132 and abs(fighter.y - opp.y) <= 46:
                        opp_idx = self.players.index(opp)
                        base = STAGES[self.stage][4] if fighter.socket is None else 18
                        dmg = max(1, base // 4) if opp.guard else base
                        pending_damage[opp_idx] += dmg
                        pending_knock[opp_idx] += fighter.face * (4.0 if opp.guard else 6.0)
                        hit_any = True
                if hit_any and fighter.socket is not None:
                    fighter.energy = min(fighter.max_energy, fighter.energy + 10.0)

        for idx, (fighter, amount) in enumerate(zip(self.players, pending_damage)):
            if amount > 0:
                fighter.hp = max(0, fighter.hp - amount)
                fighter.hit_until = now + 0.16
                fighter.x = min(910.0, max(50.0, fighter.x + pending_knock[idx]))

        # Win / stage progression checks
        if self.solo:
            player = self.players[0]
            if player.hp == 0 or now >= self.deadline:
                self.winner = 1
            elif all(d.hp == 0 for d in self.players[1:]):
                if self.stage + 1 == len(STAGES):
                    self.winner = 0
                else:
                    self.stage += 1
                    player.hp = min(player.max_hp, player.hp + 60)
                    player.energy = min(player.max_energy, player.energy + 35)
                    self.start_stage(now)
            return

        if len(self.players) == 2:
            first, second = self.players
            if min(first.hp, second.hp) == 0 or now >= self.deadline:
                self.winner = -1 if first.hp == second.hp else int(second.hp > first.hp)

    async def publish(self, now):
        if not self.started or len(self.players) < 2:
            return
        state = dict(
            type="state",
            fighters=[p.state(now) for p in self.players],
            left=max(0, math.ceil(self.deadline - now)),
            winner=self.winner,
            stage=self.stage + 1 if self.solo else None,
            totalStages=len(STAGES) if self.solo else None,
            stageKey=self.stage_key,
            stageName=STAGES[self.stage][0] if self.solo else STAGE_KEYS.get(self.stage_key, "清華大草坪"),
            briefing=now < self.resume,
            enemyHp=STAGES[self.stage][3] if self.solo else 220,
            enemiesRemaining=sum(1 for p in self.players[1:] if p.hp > 0) if self.solo else None,
            enemiesTotal=len(self.players) - 1 if self.solo else None,
        )
        for player in tuple(self.players):
            if player.socket is None:
                continue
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
                    if player.socket is not None:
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
                    if kind in ("create", "solo"):
                        if len(ROOMS) >= 64:
                            raise ValueError("房間已滿，請稍後再試")
                        code = f"{secrets.randbelow(10**ROOM_CODE_DIGITS):0{ROOM_CODE_DIGITS}d}"
                        while code in ROOMS:
                            code = f"{secrets.randbelow(10**ROOM_CODE_DIGITS):0{ROOM_CODE_DIGITS}d}"
                        stage_key = data.get("stage", "lawn")
                        room = ROOMS[code] = Room(code, solo=kind == "solo", stage_key=stage_key)
                    elif kind == "join":
                        code = str(data.get("code", "")).strip()
                        if len(code) != ROOM_CODE_DIGITS or not code.isascii() or not code.isdecimal():
                            raise ValueError("請輸入四位數房號")
                        room = ROOMS.get(code)
                        if room is None or room.started:
                            room = None
                            raise ValueError("房間不存在或已開戰")
                    else:
                        raise ValueError("請建立或加入房間")
                    slot = len(room.players)
                    player = Fighter(ws, character, slot)
                    room.players.append(player)
                    if room.solo:
                        room.started = True
                        room.start_stage(time.monotonic())
                    elif slot == 1:
                        room.started = True
                        room.deadline = time.monotonic() + 120
                    await ws.send_json(dict(type="room", code=room.code, slot=slot, solo=room.solo, stageKey=room.stage_key))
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
                    if data.get("dash") is True:
                        player.dash_req = True
                    if data.get("jump") is True:
                        player.jump_req = True
                    skill = data.get("skill")
                    if skill in SKILLS:
                        player.skill_req = skill
                    player.last_input, player.input_until = now, now + 0.25
            except (ValueError, TypeError) as exc:
                await ws.send_json(dict(type="error", message=str(exc) if player is None else "輸入錯誤"))
    finally:
        if room is not None and player is not None:
            if player in room.players:
                room.players.remove(player)
            ROOMS.pop(room.code, None)
            for peer in tuple(room.players):
                if peer.socket is None:
                    continue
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
        return web.FileResponse(PROJECT / "deployment/duel/index.html")

    app.router.add_get("/duel/", duel_page)
    app.router.add_get("/solo/", duel_page)

    async def landing(_):
        return web.FileResponse(PROJECT / "deployment/duel/home.html")

    async def roster(_):
        return web.FileResponse(PROJECT / "deployment/duel/roster.html")

    app.router.add_get("/", landing)
    app.router.add_get("/characters/", roster)

    async def training(_):
        return web.FileResponse(PROJECT / "deployment/duel/training.html")

    app.router.add_get("/training/", training)
    app.router.add_get("/alpha/", training)

    async def characters(_):
        return web.json_response(list(PROFILES.values()))

    app.router.add_get("/duel/characters", characters)
    app.router.add_static("/duel/ui/", PROJECT / "deployment/duel")
    app.router.add_static("/duel/art/", PROJECT / "assets")
    static = Path(os.getenv("CEM_WEB_ROOT", PROJECT / "build")).resolve()

    async def serve(request):
        candidate = (static / request.match_info["path"]).resolve()
        if not candidate.is_relative_to(static):
            raise web.HTTPForbidden
        if candidate.is_dir():
            candidate /= "index.html"
        if not candidate.exists():
            raise web.HTTPNotFound
        if not request.match_info["path"] or candidate == static / "index.html":
            return web.FileResponse(candidate, headers={"Cache-Control": "no-store"})
        return web.FileResponse(candidate)

    app.router.add_get("/{path:.*}", serve)
    return app


if __name__ == "__main__":
    web.run_app(application(), host="0.0.0.0", port=int(os.getenv("PORT", "3000")))
