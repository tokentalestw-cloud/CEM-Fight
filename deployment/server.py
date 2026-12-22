"""CEM Lab room-code duel & NTHU solo campaign.
Server owns movement, 3D knockback physics, diverse enemy AI, projectiles and match results.
"""
import asyncio
import json
import logging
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
STEP = 1 / 60
CORE_RESPONSE_TIMEOUT = 12
logger = logging.getLogger(__name__)
RECONNECT_GRACE_SECONDS = 2.5

COSMETIC_CATALOGS = {
    character: json.loads((PROJECT / "deployment/duel/rig-review/skins" / filename).read_text(encoding="utf-8"))
    for character, filename in (("xiang", "catalog.json"), ("fu", "fu-catalog.json"),
                                ("sheng", "sheng-catalog.json"), ("qi", "qi-catalog.json"),
                                ("xuan", "xuan-catalog.json"), ("chi", "chi-catalog.json"),
                                ("min", "min-catalog.json"), ("wei", "wei-catalog.json"), ("yun", "yun-catalog.json"))
}


def resolve_cosmetics(character, value):
    catalog = COSMETIC_CATALOGS.get(character)
    if catalog is None or os.getenv("CEM_DUEL_COSMETICS") != "1":
        return None
    values = value if isinstance(value, dict) else {}
    return {
        kind: values.get(kind) if values.get(kind) in options else options[0]
        for kind, options in catalog.items()
    }


GROUND_MIN_Y = 130.0
GROUND_MAX_Y = 658.0
ARENA_MIN_X = -288.0
ARENA_MAX_X = 1248.0

# Substantial HP pools for tactical, satisfying fights
CHARACTER_HP = {
    "fu": 460, "xiang": 460, "sheng": 580, "qi": 430, "xuan": 470,
    "chi": 460, "min": 420, "wei": 410, "yun": 480,
}

# Six distinct non-mechanical NTHU campus fantasy enemies & bosses (measured speeds, rich HP)
ENEMIES = {
    "squirrel": dict(name="靈尾松鼠精", hp=210, dmg=10, speed=138.0, mass=0.75, color="#5ce8ff"),
    "chef": dict(name="爆焰麵攤掌廚", hp=340, dmg=14, speed=96.0, mass=1.18, color="#ff8a3d"),
    "scholar": dict(name="禁書幽靈學者", hp=290, dmg=13, speed=90.0, mass=0.85, color="#7ca8ff"),
    "swordsman": dict(name="寒梅劍客", hp=360, dmg=15, speed=122.0, mass=0.95, color="#ff7ca3"),
    "golem": dict(name="晶核巨像", hp=540, dmg=19, speed=74.0, mass=1.85, color="#c47aff"),
    "phoenix": dict(name="紫電鳳凰", hp=780, dmg=18, speed=114.0, mass=1.25, color="#e39eff"),
    "hy": dict(name="第一章最終 Boss · HY", hp=980, dmg=20, speed=126.0, mass=1.16, color="#4be8ff"),
}

# Six iconic NTHU landmarks culminating in Chapter 1 Final Boss HY at Delta Building
STAGES = (
    ("清華大草坪", "lawn", ("squirrel", "squirrel")),
    ("清華小吃部", "cafeteria", ("squirrel", "chef", "squirrel")),
    ("清華圖書館", "library", ("scholar", "squirrel", "scholar")),
    ("清大梅園", "plum", ("swordsman", "squirrel", "swordsman", "squirrel")),
    ("清大材料館前", "materials", ("golem", "phoenix", "golem")),
    ("第一章最終戰 · 台達館前", "delta", ("hy",)),
)
STAGE_KEYS = {s[1]: s[0] for s in STAGES}

SKILLS = {
    "skill1": dict(cost=22, cd=2.8, dmg=36, reach=185, yrange=58, lunge=82, duration=0.28, knock=260.0, lift=170.0),
    "skill2": dict(cost=32, cd=4.6, dmg=50, reach=205, yrange=74, lunge=42, duration=0.34, knock=340.0, lift=360.0),
    "awaken": dict(cost=50, cd=8.5, dmg=103, reach=345, yrange=132, lunge=28, duration=0.42, knock=460.0, lift=440.0),
}


# Duel ultimates keep distinct targeting and impulse profiles.
ULTIMATES = {
    "fu": dict(dmg=115, reach=340, yrange=120, knock=530.0, lift=345.0),
    "sheng": dict(dmg=106, reach=285, yrange=100, lunge=62, knock=640.0, lift=180.0, forward=True),
    "xiang": dict(dmg=101, reach=382, yrange=108, lunge=45, knock=385.0, lift=400.0),
    "qi": dict(dmg=109, reach=314, yrange=155, knock=460.0, lift=260.0),
    "xuan": dict(dmg=96, reach=326, yrange=155, knock=303.0, lift=475.0),
    "chi": dict(dmg=102, reach=363, yrange=136, knock=-345.0, lift=165.0),
    "min": dict(dmg=105, reach=375, yrange=122, knock=230.0, lift=145.0),
    "wei": dict(dmg=100, reach=367, yrange=112, lunge=74, knock=450.0, lift=270.0, forward=True),
    "yun": dict(dmg=104, reach=317, yrange=162, knock=420.0, lift=455.0),
}


class Fighter:
    def __init__(self, socket, character, slot, max_hp=None):
        self.socket = socket
        self.token = secrets.token_hex(8)
        self.character = character
        self.slot = slot
        self.x = 240.0 if slot == 0 else 700.0
        self.y = 398.0
        self.z = 0.0
        self.vx = 0.0
        self.vy = 0.0
        self.vz = 0.0
        self.face = 1 if slot == 0 else -1
        enemy_cfg = ENEMIES.get(character)
        self.mass = enemy_cfg["mass"] if enemy_cfg else 1.0
        self.max_hp = max_hp if max_hp is not None else (enemy_cfg["hp"] if enemy_cfg else CHARACTER_HP.get(character, 220))
        self.hp = self.max_hp
        self.max_energy = 100.0
        self.energy = 100.0
        self.dx = self.dy = 0.0
        self.guard = self.attack = self.dash_req = self.jump_req = False
        self.skill_req = None
        self.skill_req_until = self.attack_tap_until = 0.0
        self.active_skill = None
        self.action_until = self.next_attack = self.input_until = 0.0
        self.dash_until = self.next_dash = self.hit_until = self.hitstun_until = 0.0
        self.jump_evade_until = 0.0
        self.special_cd = self.telegraph_until = 0.0
        self.pending_special = None
        self.dash_dir_x = self.dash_dir_y = 0.0
        self.cooldowns = {"skill1": 0.0, "skill2": 0.0, "awaken": 0.0}
        self.last_input = 0.0
        self.disconnected_at = None
        self.core_pressed = set()
        self.core_run = False
        self.core_heavy = False
        self.moving = False
        self.combo = 0
        self.combo_until = 0.0

    def state(self, now):
        return dict(
            character=self.character,
            x=round(self.x, 1),
            y=round(self.y, 1),
            z=round(self.z, 1),
            vx=round(self.vx, 1),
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
            telegraph=self.telegraph_until > now,
            moving=self.moving,
            combo=self.combo if now < self.combo_until else 0,
            cooldowns={k: round(max(0.0, v - now), 1) for k, v in self.cooldowns.items()},
        )


class SnapshotSender:
    """One writer per peer; coalesce unsent positions, preserve combat events."""
    def __init__(self, socket):
        self.socket = socket
        self.pending = None
        self.task = None
        self.stopped = False

    def offer(self, state):
        if self.stopped or self.socket.closed:
            return
        if self.pending is not None:
            events = self.pending.get("events", []) + state.get("events", [])
            # Fail closed instead of silently dropping combat events or growing unbounded.
            if len(events) > 256:
                self.stopped = True
                self.pending = None
                if self.task is not None:
                    self.task.cancel()
                self.task = asyncio.create_task(self.socket.close())
                return
            state = dict(state, events=events)
        self.pending = state
        if self.task is None or self.task.done():
            self.task = asyncio.create_task(self.drain())

    async def drain(self):
        try:
            while self.pending is not None and not self.stopped:
                state, self.pending = self.pending, None
                await asyncio.wait_for(self.socket.send_json(state), 0.12)
        except asyncio.CancelledError:
            raise
        except Exception:
            self.stopped = True
            self.pending = None
            try:
                await self.socket.close()
            except Exception:
                logger.debug("Snapshot socket close failed", exc_info=True)

    def stop(self):
        self.stopped = True
        self.pending = None
        if self.task is not None and not self.task.done():
            self.task.cancel()


class Room:
    def __init__(self, code, solo=False, stage_key="lawn"):
        self.code = code
        self.core_key = secrets.token_hex(12)
        self.shared_state = None
        self.cosmetics = {}
        self.paused_at = None
        self.solo = solo
        self.stage = 0
        self.stage_key = stage_key if stage_key in STAGE_KEYS else "lawn"
        self.resume = 0.0
        self.hitstop_until = 0.0
        self.players = []
        self.projectiles = []
        self.pending_events = []
        self.started = False
        self.winner = None
        self.deadline = time.monotonic() + 600

    def start_stage(self, now):
        player = self.players[0]
        player.x, player.y, player.z = 210.0, 400.0, 0.0
        player.vx = player.vy = player.vz = 0.0
        player.face = 1
        player.next_attack = now + 0.8
        player.action_until = 0.0
        player.active_skill = None
        player.hitstun_until = 0.0
        _, map_key, squad = STAGES[self.stage]
        self.stage_key = map_key
        self.projectiles.clear()
        self.pending_events.clear()
        enemies = []
        for i, kind in enumerate(squad):
            enemy = Fighter(None, kind, i + 1)
            col = i % 2
            row = i // 2
            enemy.x = min(875.0, 610.0 + col * 120.0 + row * 38.0)
            enemy.y = min(GROUND_MAX_Y - 8, max(GROUND_MIN_Y + 8, 348.0 + (i * 34) % 110))
            enemy.next_attack = now + 2.2 + i * 0.8
            enemy.special_cd = now + 3.6 + i * 0.9
            enemies.append(enemy)
        self.players[1:] = enemies
        self.deadline = now + 150
        self.resume = now

    def _targets_for(self, slot):
        if self.solo:
            if slot == 0:
                return [p for p in self.players[1:] if p.hp > 0]
            return [self.players[0]] if self.players[0].hp > 0 else []
        return [p for i, p in enumerate(self.players) if i != slot and p.hp > 0]

    def _apply_hit(self, attacker, opp, opp_idx, dmg, knock, lift, heavy, now, max_z=None):
        if opp.hp <= 0:
            return False
        if opp.dash_until > now or opp.jump_evade_until > now or (max_z is not None and opp.z > max_z):
            self.pending_events.append(dict(
                kind="evade", x=round(opp.x, 1), y=round(opp.y, 1), z=round(opp.z, 1), target=opp_idx,
            ))
            return False
        guarded = opp.guard and (attacker.x - opp.x) * opp.face >= -20
        actual = max(2, dmg // 4) if guarded else dmg
        opp.hp = max(0, opp.hp - actual)
        opp.hit_until = now + (0.14 if guarded else 0.22)
        push_dir = 1.0 if opp.x >= attacker.x else -1.0
        inv_mass = 1.0 / max(0.65, opp.mass)
        if guarded:
            opp.vx += push_dir * knock * 0.35 * inv_mass
        else:
            opp.vx += push_dir * knock * inv_mass * (1.12 if heavy else 1.04)
            opp.vy += max(-.24, min(.24, (opp.y - attacker.y) / 145)) * knock * inv_mass
            if lift > 0 and opp.mass < 1.65:
                opp.vz = max(opp.vz, lift * inv_mass)
            # Hitstun interrupts non-super-armor enemies
            if opp.character != "golem" or heavy:
                opp.hitstun_until = max(opp.hitstun_until, now + (0.34 if heavy else 0.20))
                opp.telegraph_until = 0.0
                opp.pending_special = None
        if self.solo and opp is self.players[0] and attacker is not opp and not guarded:
            if now > getattr(opp, "gang_until", 0.0):
                opp.gang_hits = 0
            opp.gang_hits = getattr(opp, "gang_hits", 0) + 1
            opp.gang_until = now + 2.4
            opp.hitstun_until = min(opp.hitstun_until, now + 0.16)
            if opp.gang_hits >= 3:
                opp.gang_hits = 0
                opp.jump_evade_until = max(opp.jump_evade_until, now + 0.9)
                opp.hitstun_until = 0.0
        if attacker.socket is not None:
            attacker.combo = (attacker.combo + 1) if now < attacker.combo_until else 1
            attacker.combo_until = now + 2.4
            attacker.energy = min(attacker.max_energy, attacker.energy + (12.0 if heavy else 9.0))
        if heavy and not guarded:
            self.hitstop_until = max(self.hitstop_until, now + 0.035)
        elif not guarded:
            self.hitstop_until = max(self.hitstop_until, now + 0.020)
        self.pending_events.append(dict(
            kind="guard" if guarded else "hit",
            x=round(opp.x, 1), y=round(opp.y, 1), z=round(opp.z, 1),
            dmg=actual, heavy=heavy, target=opp_idx, slot=attacker.slot, move=attacker.active_skill,
            dir=push_dir,
        ))
        return True

    def _step_enemy_ai_paced(self, enemy, idx, player, now):
        """Run enemy AI with a room-wide single-attacker token, slower cadence and wall stand-off."""
        blocked = now < getattr(self, "enemy_token_until", 0.0)
        sc, na = enemy.special_cd, enemy.next_attack
        if blocked:
            enemy.special_cd = enemy.next_attack = 1e18
        self._step_enemy_ai(enemy, idx, player, now)
        if blocked:
            if enemy.special_cd == 1e18:
                enemy.special_cd = sc
            if enemy.next_attack == 1e18:
                enemy.next_attack = na
            enemy.attack = False
            dx = player.x - enemy.x
            near_wall = player.x < ARENA_MIN_X + 110 or player.x > ARENA_MAX_X - 110
            if abs(dx) < (170 if near_wall else 125) and not enemy.pending_special:
                enemy.dx = -math.copysign(1.0, dx)
            return
        started = False
        if enemy.special_cd != sc:
            enemy.special_cd = now + (enemy.special_cd - now) * 1.35
            started = True
        if enemy.next_attack != na:
            enemy.next_attack = now + (enemy.next_attack - now) * 1.3
            started = True
        if enemy.attack and now >= enemy.next_attack - 1e-6:
            started = True
        if started:
            self.enemy_token_until = now + 0.85

    def _step_enemy_ai(self, enemy, idx, player, now):
        kind = enemy.character
        cfg = ENEMIES[kind]
        dx = player.x - enemy.x
        dy = player.y - enemy.y
        dist = math.hypot(dx, dy)
        enemy.guard = False
        enemy.attack = False
        enemy.input_until = now + 1.0

        # Execute pending telegraphed special when telegraph finishes
        if enemy.pending_special and now >= enemy.telegraph_until:
            sp = enemy.pending_special
            enemy.pending_special = None
            enemy.action_until = now + 0.32
            enemy.active_skill = sp
            if sp == "flame_burst":
                enemy.vx += enemy.face * 180.0
                if abs(dx) <= 175 and abs(dy) <= 78:
                    self._apply_hit(enemy, player, 0, cfg["dmg"] + 8, 340.0, 200.0, True, now, max_z=34.0)
            elif sp == "quake":
                if abs(dx) <= 210 and abs(dy) <= 88:
                    self._apply_hit(enemy, player, 0, cfg["dmg"] + 10, 300.0, 360.0, True, now, max_z=32.0)
            elif sp == "iaido":
                enemy.dash_until = now + 0.22
                enemy.dash_dir_x = float(enemy.face)
                enemy.dash_dir_y = 0.0
                if abs(dx) <= 215 and abs(dy) <= 56:
                    self._apply_hit(enemy, player, 0, cfg["dmg"] + 7, 290.0, 140.0, True, now, max_z=38.0)
            elif sp == "thunder_dive":
                enemy.vx = enemy.face * 340.0
                enemy.vz = 140.0
                for ang in (-0.28, 0.0, 0.28):
                    self.projectiles.append(dict(
                        owner=idx, x=enemy.x + enemy.face * 24, y=enemy.y, z=36.0,
                        vx=enemy.face * math.cos(ang) * 410.0, vy=math.sin(ang) * 130.0,
                        dmg=cfg["dmg"], color="#f5d76e", kind="feather", ttl=2.0,
                    ))
                if abs(dx) <= 185 and abs(dy) <= 75:
                    self._apply_hit(enemy, player, 0, cfg["dmg"] + 9, 320.0, 240.0, True, now, max_z=52.0)
            return

        if enemy.telegraph_until > now:
            enemy.dx = enemy.dy = 0.0
            return

        flank = 1 if idx % 2 == 0 else -1
        flank_y = ((idx // 2) - 0.5) * 32.0

        if kind == "squirrel":
            # Fast agile skitterer that leaps & pounces
            tx = player.x + flank * 88.0
            ty = min(GROUND_MAX_Y - 6, max(GROUND_MIN_Y + 6, player.y + flank_y))
            enemy.dx = math.copysign(1.0, tx - enemy.x) if abs(tx - enemy.x) > 22 else 0.0
            enemy.dy = math.copysign(1.0, ty - enemy.y) if abs(ty - enemy.y) > 14 else 0.0
            if now >= enemy.special_cd and 110 < dist < 290 and enemy.z <= 1:
                enemy.special_cd = now + 3.2
                enemy.vz = 420.0
                enemy.vx = math.copysign(320.0, dx)
                enemy.action_until = now + 0.28
                enemy.active_skill = "pounce"
            enemy.attack = abs(dx) <= 112 and abs(dy) <= 44

        elif kind == "chef":
            # Aggressive wok brawler + circular Flame Burst
            tx = player.x + flank * 95.0
            ty = min(GROUND_MAX_Y - 6, max(GROUND_MIN_Y + 6, player.y + flank_y))
            enemy.dx = math.copysign(1.0, tx - enemy.x) if abs(tx - enemy.x) > 24 else 0.0
            enemy.dy = math.copysign(1.0, ty - enemy.y) if abs(ty - enemy.y) > 16 else 0.0
            if now >= enemy.special_cd and dist < 175:
                enemy.special_cd = now + 4.4
                enemy.telegraph_until = now + 0.45
                enemy.pending_special = "flame_burst"
                return
            enemy.attack = abs(dx) <= 120 and abs(dy) <= 48

        elif kind == "scholar":
            # Ranged kiter: fires Rune Bolts and teleports if cornered
            if dist < 135 and now >= enemy.special_cd:
                enemy.special_cd = now + 3.8
                enemy.x = min(ARENA_MAX_X - 40, max(ARENA_MIN_X + 40, player.x + (-1 if player.x > 480 else 1) * 290.0))
                enemy.y = min(GROUND_MAX_Y - 12, max(GROUND_MIN_Y + 12, player.y))
                self.pending_events.append(dict(kind="blink", x=round(enemy.x, 1), y=round(enemy.y, 1), z=40.0, color="#7ca8ff"))
                return
            desired = 275.0
            if abs(dx) < desired - 40:
                enemy.dx = -math.copysign(1.0, dx)
            elif abs(dx) > desired + 45:
                enemy.dx = math.copysign(1.0, dx)
            else:
                enemy.dx = 0.0
            enemy.dy = math.copysign(1.0, dy) if abs(dy) > 20 else 0.0
            if now >= enemy.next_attack and abs(dy) <= 58:
                enemy.next_attack = now + 2.1
                enemy.action_until = now + 0.26
                enemy.active_skill = "rune_bolt"
                self.projectiles.append(dict(
                    owner=idx, x=enemy.x + enemy.face * 26, y=enemy.y, z=56.0,
                    vx=enemy.face * 370.0, vy=0.0, dmg=cfg["dmg"], color="#7ca8ff", kind="rune", ttl=2.4,
                ))

        elif kind == "swordsman":
            # Precision duelist: stalks, occasionally guards, executes Iaido Dash-Slash
            tx = player.x + flank * 115.0
            ty = min(GROUND_MAX_Y - 6, max(GROUND_MIN_Y + 6, player.y + flank_y * 0.6))
            enemy.dx = math.copysign(1.0, tx - enemy.x) if abs(tx - enemy.x) > 26 else 0.0
            enemy.dy = math.copysign(1.0, ty - enemy.y) if abs(ty - enemy.y) > 16 else 0.0
            if player.action_until > now and dist < 150 and (idx + int(now * 2)) % 3 == 0:
                enemy.guard = True
                enemy.dx = enemy.dy = 0.0
                return
            if now >= enemy.special_cd and 90 < abs(dx) < 220 and abs(dy) < 55:
                enemy.special_cd = now + 4.0
                enemy.telegraph_until = now + 0.36
                enemy.pending_special = "iaido"
                return
            enemy.attack = abs(dx) <= 128 and abs(dy) <= 46

        elif kind == "golem":
            # Heavy crystal juggernaut + Crystal Quake AoE
            tx = player.x + flank * 105.0
            ty = min(GROUND_MAX_Y - 6, max(GROUND_MIN_Y + 6, player.y))
            enemy.dx = math.copysign(1.0, tx - enemy.x) if abs(tx - enemy.x) > 28 else 0.0
            enemy.dy = math.copysign(1.0, ty - enemy.y) if abs(ty - enemy.y) > 20 else 0.0
            if now >= enemy.special_cd and dist < 195:
                enemy.special_cd = now + 5.2
                enemy.telegraph_until = now + 0.58
                enemy.pending_special = "quake"
                return
            enemy.attack = abs(dx) <= 130 and abs(dy) <= 52

        elif kind == "phoenix":
            # Final boss: swoops, fires 3-way lightning feathers & thunder dive
            tx = player.x + flank * 175.0
            ty = min(GROUND_MAX_Y - 10, max(GROUND_MIN_Y + 10, player.y + math.sin(now * 2.2) * 42.0))
            enemy.dx = math.copysign(1.0, tx - enemy.x) if abs(tx - enemy.x) > 30 else 0.0
            enemy.dy = math.copysign(1.0, ty - enemy.y) if abs(ty - enemy.y) > 18 else 0.0
            if now >= enemy.special_cd:
                enemy.special_cd = now + 4.2
                enemy.telegraph_until = now + 0.42
                enemy.pending_special = "thunder_dive"
                return
            if now >= enemy.next_attack and dist > 140:
                enemy.next_attack = now + 2.0
                enemy.action_until = now + 0.26
                enemy.active_skill = "feather"
                self.projectiles.append(dict(
                    owner=idx, x=enemy.x + enemy.face * 24, y=enemy.y, z=58.0,
                    vx=enemy.face * 420.0, vy=max(-90.0, min(90.0, dy * 0.7)),
                    dmg=cfg["dmg"], color="#f5d76e", kind="feather", ttl=2.2,
                ))
            enemy.attack = abs(dx) <= 132 and abs(dy) <= 50

    def step(self, now):
        if not self.started or self.winner is not None or self.paused_at is not None:
            return
        if now < self.resume or now < self.hitstop_until:
            return

        # Solo AI for all living enemies
        if self.solo:
            player = self.players[0]
            for idx, enemy in enumerate(self.players[1:], start=1):
                if enemy.hp <= 0 or now < enemy.hitstun_until:
                    enemy.dx = enemy.dy = 0.0
                    enemy.attack = enemy.guard = False
                    continue
                self._step_enemy_ai_paced(enemy, idx, player, now)

        # Movement, velocity physics, jump, dash, energy regen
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
                fighter.energy = min(fighter.max_energy, fighter.energy + 7.0 * STEP)

            stunned = now < fighter.hitstun_until
            if not stunned:
                if fighter.jump_req and fighter.z <= 0.01:
                    fighter.vz = 595.0
                    fighter.jump_evade_until = now + 0.20
                    fighter.jump_req = False
                if fighter.dash_req and now >= fighter.next_dash:
                    fighter.dash_until = now + 0.24
                    fighter.next_dash = now + 0.60
                    fighter.dash_dir_x = fighter.dx if abs(fighter.dx) > 0.1 else float(fighter.face)
                    fighter.dash_dir_y = fighter.dy * 0.55
                    fighter.dash_req = False

            if fighter.dash_until > now:
                fighter.x += fighter.dash_dir_x * 540.0 * STEP
                fighter.y += fighter.dash_dir_y * 300.0 * STEP
                fighter.moving = True
            elif not stunned:
                enemy_cfg = ENEMIES.get(fighter.character)
                air_boost = 1.16 if (fighter.socket is not None and fighter.z > 8) else 1.0
                speed = (enemy_cfg["speed"] if enemy_cfg else (110.0 if fighter.guard else 285.0)) * air_boost
                fighter.x += fighter.dx * speed * STEP
                fighter.y += fighter.dy * speed * 0.62 * STEP
                fighter.moving = abs(fighter.dx) > 0.05 or abs(fighter.dy) > 0.05
            else:
                fighter.moving = False

            # Apply knockback velocity & friction
            if abs(fighter.vx) > 2.0 or abs(fighter.vy) > 2.0:
                fighter.x += fighter.vx * STEP
                fighter.y += fighter.vy * STEP
                damp = math.exp(-9.5 * STEP)
                fighter.vx *= damp
                fighter.vy *= damp
            else:
                fighter.vx = fighter.vy = 0.0

            # Arena bounds + subtle wall bounce on hard knockback
            if fighter.x < ARENA_MIN_X:
                fighter.x = ARENA_MIN_X
                if fighter.vx < -140:
                    fighter.vx = -fighter.vx * 0.35
                else:
                    fighter.vx = 0.0
            elif fighter.x > ARENA_MAX_X:
                fighter.x = ARENA_MAX_X
                if fighter.vx > 140:
                    fighter.vx = -fighter.vx * 0.35
                else:
                    fighter.vx = 0.0
            fighter.y = min(GROUND_MAX_Y, max(GROUND_MIN_Y, fighter.y))

            # Vertical physics + subtle ground bounce on heavy fall
            if fighter.z > 0 or fighter.vz != 0:
                fighter.z += fighter.vz * STEP
                fighter.vz -= 1460.0 * STEP
                if fighter.z <= 0:
                    fighter.z = 0.0
                    if fighter.vz < -380 and stunned:
                        fighter.vz = -fighter.vz * 0.25
                    else:
                        fighter.vz = 0.0

        # Facing updates
        if self.solo:
            player = self.players[0]
            if abs(player.dx) > 0.12 and now >= player.hitstun_until:
                player.face = 1 if player.dx > 0 else -1
            else:
                living = [p for p in self.players[1:] if p.hp > 0]
                if living:
                    nearest = min(living, key=lambda d: math.hypot(d.x - player.x, d.y - player.y))
                    if abs(nearest.x - player.x) > 4:
                        player.face = 1 if nearest.x > player.x else -1
            for enemy in self.players[1:]:
                if enemy.hp > 0 and now >= enemy.hitstun_until and abs(player.x - enemy.x) > 3:
                    enemy.face = 1 if player.x > enemy.x else -1
        elif len(self.players) == 2:
            first, second = self.players
            if abs(first.x - second.x) > 2:
                first.face = 1 if second.x > first.x else -1
                second.face = -first.face

        # Update projectiles & hit tests (jumpable whenever opp.z > 54!)
        next_proj = []
        for proj in self.projectiles:
            proj["x"] += proj["vx"] * STEP
            proj["y"] += proj["vy"] * STEP
            proj["ttl"] -= STEP
            if proj["ttl"] <= 0 or not (ARENA_MIN_X - 40 <= proj["x"] <= ARENA_MAX_X + 40):
                continue
            hit = False
            owner = self.players[proj["owner"]] if proj["owner"] < len(self.players) else None
            if owner:
                for opp in self._targets_for(proj["owner"]):
                    if abs(proj["x"] - opp.x) <= 44 and abs(proj["y"] - opp.y) <= 36:
                        if opp.z > 54 or opp.jump_evade_until > now or opp.dash_until > now:
                            continue  # cleanly jumped / dashed over projectile!
                        opp_idx = self.players.index(opp)
                        self._apply_hit(owner, opp, opp_idx, proj["dmg"], 190.0, 90.0, False, now)
                        hit = True
                        break
            if not hit:
                next_proj.append(proj)
        self.projectiles = next_proj

        # Combat: player skills & normal/aerial attacks
        for slot, fighter in enumerate(self.players):
            if fighter.hp <= 0 or fighter.guard or now < fighter.hitstun_until:
                continue
            targets = self._targets_for(slot)

            if fighter.skill_req_until < now:
                fighter.skill_req = None
            if fighter.socket is not None and fighter.skill_req in SKILLS:
                sk_name = fighter.skill_req
                sk = SKILLS[sk_name]
                if sk_name == "awaken":
                    sk = {**sk, **ULTIMATES.get(fighter.character, {})}
                if now >= fighter.cooldowns[sk_name] and fighter.energy >= sk["cost"] and now >= fighter.next_attack - 0.12:
                    fighter.energy -= sk["cost"]
                    fighter.cooldowns[sk_name] = now + sk["cd"]
                    fighter.next_attack = now + sk["duration"]
                    fighter.action_until = now + sk["duration"]
                    fighter.active_skill = sk_name
                    self.pending_events.append(dict(kind="skill", slot=slot, move=sk_name,
                                                    x=round(fighter.x + fighter.face * 55, 1),
                                                    y=round(fighter.y, 1), z=round(fighter.z, 1)))
                    fighter.x = min(ARENA_MAX_X, max(ARENA_MIN_X, fighter.x + fighter.face * sk["lunge"]))
                    for opp in targets:
                        dx = opp.x - fighter.x
                        in_front = not (sk_name == "skill1" or sk.get("forward")) or dx * fighter.face >= -48
                        if in_front and abs(dx) <= sk["reach"] and abs(opp.y - fighter.y) <= sk["yrange"]:
                            opp_idx = self.players.index(opp)
                            self._apply_hit(fighter, opp, opp_idx, round(sk["dmg"] * 1.25), sk["knock"], sk["lift"], True, now)
                    fighter.skill_req = None
                    continue
                if now < fighter.cooldowns[sk_name] or fighter.energy < sk["cost"]:
                    fighter.skill_req = None

            if (fighter.attack or now < fighter.attack_tap_until) and now >= fighter.next_attack:
                fighter.attack_tap_until = 0.0
                is_enemy = fighter.socket is None
                air_atk = not is_enemy and fighter.z > 24
                fighter.next_attack = now + (2.1 if is_enemy else 0.34)
                fighter.action_until = now + 0.22
                fighter.active_skill = None
                if not is_enemy:
                    fighter.x = min(ARENA_MAX_X, max(ARENA_MIN_X, fighter.x + fighter.face * (26.0 if air_atk else 10.0)))
                    if air_atk:
                        fighter.vz = min(fighter.vz, -240.0)
                for opp in targets:
                    if abs(fighter.x - opp.x) <= (148 if air_atk else 134) and abs(fighter.y - opp.y) <= 48:
                        opp_idx = self.players.index(opp)
                        # Ground melee attacks cleanly miss jumping opponents (max_z=28)
                        max_z = 28.0 if (is_enemy or (not air_atk and fighter.z <= 12)) else None
                        base = ENEMIES[fighter.character]["dmg"] if is_enemy else (24 if air_atk else 18)
                        knock = 140.0 if is_enemy else (210.0 if air_atk else 135.0)
                        lift = 0.0 if is_enemy else (220.0 if (air_atk or (fighter.combo + 1) % 3 == 0) else 0.0)
                        heavy = not is_enemy and (air_atk or (fighter.combo + 1) % 3 == 0)
                        self._apply_hit(fighter, opp, opp_idx, base, knock, lift, heavy, now, max_z=max_z)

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
                    player.hp = min(player.max_hp, player.hp + 140)
                    player.energy = min(player.max_energy, player.energy + 55)
                    self.start_stage(now)
            return

        if len(self.players) == 2:
            first, second = self.players
            if min(first.hp, second.hp) == 0 or now >= self.deadline:
                self.winner = -1 if first.hp == second.hp else int(second.hp > first.hp)

    async def publish(self, now):
        if not self.started or len(self.players) < 2:
            return
        events = self.pending_events[:]
        self.pending_events.clear()
        state = dict(
            type="state",
            fighters=[p.state(now) for p in self.players],
            projectiles=[
                dict(x=round(p["x"], 1), y=round(p["y"], 1), z=round(p["z"], 1), color=p["color"], kind=p["kind"])
                for p in self.projectiles
            ],
            events=events,
            left=max(0, math.ceil(self.deadline - now)),
            winner=self.winner,
            peerPaused=self.paused_at is not None,
            stage=self.stage + 1 if self.solo else None,
            totalStages=len(STAGES) if self.solo else None,
            stageKey=self.stage_key,
            stageName=STAGES[self.stage][0] if self.solo else STAGE_KEYS.get(self.stage_key, "清華大草坪"),
            briefing=False,
            enemiesRemaining=sum(1 for p in self.players[1:] if p.hp > 0) if self.solo else None,
            enemiesTotal=len(self.players) - 1 if self.solo else None,
        )
        if self.shared_state:
            state.update(self.shared_state,sharedCore=True)
        if self.cosmetics:
            state["cosmetics"] = self.cosmetics
        # Never await network writes inside the 60 Hz simulation.
        for player in tuple(self.players):
            socket = player.socket
            if socket is None:
                continue
            sender = getattr(player, "snapshot_sender", None)
            if sender is None or sender.socket is not socket:
                if sender is not None:
                    sender.stop()
                sender = player.snapshot_sender = SnapshotSender(socket)
            sender.offer(state)


def core_request(room, now):
    inputs = []
    for player in room.players:
        if player.socket is not None and now < player.input_until:
            inputs.append(dict(x=player.dx, y=player.dy,
                held=dict(attack=player.attack, guard=player.guard, run=player.core_run, heavy=player.core_heavy),
                pressed=sorted(player.core_pressed)))
        else:
            inputs.append(None)
        player.core_pressed.clear()
    return dict(key=room.core_key, lineup=[p.character for p in room.players],
                map=room.stage_key, inputs=inputs, expired=now >= room.deadline,
                paused=room.paused_at is not None or room.winner is not None)


async def simulate(app, worker=None):
    while True:
        start = time.monotonic()
        rooms = []
        for code, room in tuple(ROOMS.items()):
            if start > room.deadline + 60:
                ROOMS.pop(code, None)
                for player in room.players:
                    if player.socket is not None:
                        await player.socket.close()
                continue
            if worker and room.started and not room.solo:
                rooms.append(room)
            elif not worker or room.solo:
                room.step(start)
        if worker:
            worker.stdin.write((json.dumps([core_request(room,start) for room in rooms])+"\n").encode())
            await worker.stdin.drain()
            line = await asyncio.wait_for(worker.stdout.readline(), CORE_RESPONSE_TIMEOUT)
            if not line:
                raise RuntimeError("shared duel core stopped")
            packet = json.loads(line)
            for room in rooms:
                if ROOMS.get(room.code) is room:
                    state = packet[room.core_key]
                    room.shared_state = state
                    if room.winner is None:
                        room.winner = state["winner"]
                    else:
                        state["winner"] = room.winner
        await asyncio.gather(*(room.publish(start) for room in tuple(ROOMS.values())))
        await asyncio.sleep(max(0, STEP - (time.monotonic() - start)))


async def engine(app):
    worker = None
    if os.environ.get("CEM_DUEL_CORE") == "shared":
        try:
            worker = await asyncio.create_subprocess_exec(
                "node", str(PROJECT / "deployment/duel-core.mjs"),
                stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                limit=1024*1024)
            # Wait for the worker to parse its modules before we accept rooms.
            worker.stdin.write(b"[]\n")
            await worker.stdin.drain()
            reply = await asyncio.wait_for(worker.stdout.readline(), CORE_RESPONSE_TIMEOUT)
            if json.loads(reply) != {}:
                raise RuntimeError("Unexpected shared duel core startup reply")
        except (OSError, ValueError, RuntimeError, asyncio.TimeoutError):
            logger.exception("Shared duel worker unavailable at startup; starting legacy duel service")
            if worker and worker.returncode is None:
                worker.terminate()
                await worker.wait()
            worker = None
    app["shared_core_enabled"] = worker is not None
    task = asyncio.create_task(simulate(app, worker))
    app["combat_task"] = task
    def log_failure(done):
        if not done.cancelled() and (error := done.exception()) is not None:
            logger.error("Duel combat loop stopped", exc_info=error)
    task.add_done_callback(log_failure)
    yield
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)
    if worker and worker.returncode is None:
        worker.terminate()
        await worker.wait()


async def _close_room_peers(room, leaver):
    if leaver in room.players:
        room.players.remove(leaver)
    ROOMS.pop(room.code, None)
    for peer in tuple(room.players):
        if peer.socket is None:
            continue
        try:
            await peer.socket.send_json({"type": "left"})
            await peer.socket.close()
        except Exception:
            pass


async def _grace_expire(room, leaver, disconnected_at):
    await asyncio.sleep(RECONNECT_GRACE_SECONDS)
    if ROOMS.get(room.code) is room and leaver.socket is None and leaver.disconnected_at == disconnected_at:
        await _close_room_peers(room, leaver)


async def socket_handler(request):
    ws = web.WebSocketResponse(max_msg_size=1024, heartbeat=25)
    await ws.prepare(request)
    room = player = None
    explicit_leave = False
    last_ping = 0.0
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
                    if kind == "rejoin":
                        code = str(data.get("code", "")).strip()
                        token = str(data.get("token", "")).strip()
                        cand_room = ROOMS.get(code)
                        if cand_room is None:
                            raise ValueError("房間已結束")
                        matched = next((p for p in cand_room.players if p.token == token), None)
                        if matched is None:
                            raise ValueError("重連憑證無效")
                        room = cand_room
                        player = matched
                        stale_socket = player.socket
                        player.socket = ws
                        if stale_socket is not None and stale_socket is not ws:
                            asyncio.create_task(stale_socket.close())
                        player.dx = player.dy = player.input_until = 0
                        player.attack = player.guard = player.dash_req = player.jump_req = False
                        player.core_pressed.clear()
                        player.disconnected_at = None
                        if room.paused_at is not None and all(p.socket is not None for p in room.players):
                            room.deadline += time.monotonic()-room.paused_at
                            room.paused_at = None
                        await ws.send_json(dict(
                            type="room", code=room.code, slot=player.slot,
                            solo=room.solo, stageKey=room.stage_key,
                            token=player.token, rejoined=True
                        ))
                        continue

                    character = data.get("character")
                    if not isinstance(character, str) or character not in PROFILES:
                        raise ValueError("請先選擇角色")
                    if kind == "solo":
                        raise ValueError("請從 /solo/ 開始單人闖關")
                    if kind == "create":
                        if len(ROOMS) >= 64:
                            raise ValueError("房間已滿，請稍後再試")
                        code = f"{secrets.randbelow(10**ROOM_CODE_DIGITS):0{ROOM_CODE_DIGITS}d}"
                        while code in ROOMS:
                            code = f"{secrets.randbelow(10**ROOM_CODE_DIGITS):0{ROOM_CODE_DIGITS}d}"
                        stage_key = data.get("stage", "lawn")
                        room = ROOMS[code] = Room(code, stage_key=stage_key)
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
                    cosmetics = resolve_cosmetics(character, data.get("cosmetics"))
                    if cosmetics is not None:
                        room.cosmetics[slot] = cosmetics
                    if room.solo:
                        room.started = True
                        room.start_stage(time.monotonic())
                    elif slot == 1:
                        room.started = True
                        room.deadline = time.monotonic() + 120
                    await ws.send_json(dict(
                        type="room", code=room.code, slot=slot,
                        solo=room.solo, stageKey=room.stage_key, token=player.token
                    ))
                elif data.get("type") == "leave":
                    explicit_leave = True
                    break
                elif data.get("type") == "ping":
                    if player.socket is not ws:
                        break
                    now = time.monotonic()
                    probe = data.get("id")
                    if type(probe) is int and 0 <= probe <= 2**53-1 and now-last_ping >= 0.5:
                        last_ping = now
                        await ws.send_json(dict(type="pong", id=probe))
                elif data.get("type") == "input":
                    if player.socket is not ws:
                        break
                    now = time.monotonic()
                    if now - player.last_input < 0.010:
                        continue
                    dx, dy = data.get("x", 0), data.get("y", 0)
                    if any(type(v) not in (int, float) or not -1 <= v <= 1 for v in (dx, dy)):
                        continue
                    magnitude = max(1, math.hypot(dx, dy))
                    player.dx, player.dy = dx / magnitude, dy / magnitude
                    player.guard = data.get("guard") is True
                    player.attack = data.get("attack") is True
                    player.core_run = data.get("run") is True
                    player.core_heavy = data.get("heavy") is True
                    if data.get("heavyTap") is True:
                        player.core_pressed.add("heavy")
                    if data.get("attackTap") is True or (not request.app["shared_core_enabled"] and data.get("heavyTap") is True):
                        player.attack_tap_until = now + .16
                        player.core_pressed.add("attack")
                    if data.get("dash") is True:
                        player.dash_req = True
                        player.core_pressed.add("dash")
                    if data.get("jump") is True:
                        player.jump_req = True
                        player.core_pressed.add("jump")
                    skill = data.get("skill")
                    if skill in SKILLS:
                        player.skill_req = skill
                        player.skill_req_until = now + .16
                        player.core_pressed.add(skill)
                    player.last_input, player.input_until = now, now + 0.25
            except (ValueError, TypeError) as exc:
                await ws.send_json(dict(type="error", message=str(exc) if player is None else "輸入錯誤"))
    finally:
        if room is not None and player is not None and player.socket is ws:
            sender = getattr(player, "snapshot_sender", None)
            if sender is not None and sender.socket is ws:
                sender.stop()
                player.snapshot_sender = None
            player.socket = None
            if not room.solo and room.started and room.winner is None and not explicit_leave:
                player.dx = player.dy = player.input_until = 0
                player.attack = player.guard = player.dash_req = player.jump_req = False
                player.skill_req = None
                player.core_pressed.clear()
                player.disconnected_at = time.monotonic()
                if room.paused_at is None:
                    room.paused_at = player.disconnected_at
                asyncio.create_task(_grace_expire(room, player, player.disconnected_at))
                for peer in tuple(room.players):
                    if peer is not player and peer.socket is not None:
                        try:
                            await peer.socket.send_json({"type": "reconnecting", "slot": player.slot})
                        except Exception:
                            pass
            else:
                await _close_room_peers(room, player)
    return ws


@web.middleware
async def no_stale_code(request, handler):
    """Always revalidate code/pages so mismatched cached ES modules can't hide sprites."""
    resp = await handler(request)
    try:
        if request.path.endswith((".html", ".js", ".mjs", ".css", ".json")) or request.path.endswith("/"):
            resp.headers["Cache-Control"] = "no-cache"
    except Exception:
        pass
    return resp


def application():
    app = web.Application(middlewares=[no_stale_code])
    app.cleanup_ctx.append(engine)

    async def health(_):
        healthy = not app["combat_task"].done()
        return web.json_response({"ok": healthy}, status=200 if healthy else 503,
                                 headers={"X-CEM-Release": os.getenv("RENDER_GIT_COMMIT", "local")[:12],
                                          "Cache-Control": "no-store"})

    app.router.add_get("/health", health)
    app.router.add_get("/duel/ws", socket_handler)

    async def duel_page(_):
        return web.FileResponse(PROJECT / "deployment/duel/index.html")

    app.router.add_get("/duel/", duel_page)
    async def solo_page(_):
        text = (PROJECT / "deployment/duel/index.html").read_text(encoding="utf-8")
        text = text.replace("連線對戰", "單人闖關 · 第一章")
        text = text.replace('<button id="create">建立房間</button>', '<button id="create">開始第一章闖關（1–6 關）</button>')
        text = text.replace('<p id="solo-summary" hidden>', '<p id="solo-summary">')
        for element in ('div id="join-row"', 'div id="stage-row"', 'button id="copy"'):
            text = text.replace("<" + element + ">", "<" + element + " hidden>")
        text = text.replace("兩位玩家共用同一個四位數房號。", "從清華大草坪出發，依序挑戰六個地標。")
        return web.Response(text=text, content_type="text/html")

    app.router.add_get("/solo/", solo_page)

    async def landing(_):
        return web.FileResponse(PROJECT / "deployment/duel/home.html", headers={"Cache-Control": "no-store"})

    async def roster(_):
        return web.FileResponse(PROJECT / "deployment/duel/roster.html")

    app.router.add_get("/", landing)
    app.router.add_get("/characters/", roster)

    async def training(_):
        return web.FileResponse(PROJECT / "deployment/duel/training.html")

    app.router.add_get("/training/", training)
    app.router.add_get("/alpha/", training)

    async def animation_studio(_):
        return web.FileResponse(PROJECT / "deployment/duel/animation-studio/index.html")

    app.router.add_get("/duel/animation-studio/", animation_studio)

    async def characters(_):
        return web.json_response(list(PROFILES.values()))

    app.router.add_get("/duel/characters", characters)
    app.router.add_static("/duel/data/", PROJECT / "deployment/duel/data")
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
