import asyncio
import os
import re

import aiohttp

BASE = os.getenv("CEM_TEST_URL", "http://localhost:3000")


async def receive(client, match):
    async with asyncio.timeout(25):
        while True:
            event = await client.receive_json()
            if match(event):
                return event


async def hold(client, **values):
    while True:
        await client.send_json({"type": "input", **values})
        await asyncio.sleep(0.04)


async def run():
    async with aiohttp.ClientSession(trust_env=True) as http:
        async with http.get(BASE + "/health") as health:
            assert await health.json() == {"ok": True}
        async with http.ws_connect(BASE + "/duel/ws") as first, http.ws_connect(BASE + "/duel/ws") as second:
            await first.send_json({"type": "create", "character": "fu"})
            room = await receive(first, lambda e: e["type"] == "room")
            assert re.fullmatch(r"[0-9]{4}", room["code"]), room
            await second.send_json({"type": "join", "character": "yun", "code": "123456"})
            invalid = await receive(second, lambda e: e["type"] == "error")
            assert "四位數" in invalid["message"]
            await second.send_json({"type": "join", "character": "yun", "code": room["code"]})
            await receive(second, lambda e: e["type"] == "room")
            await receive(first, lambda e: e["type"] == "state")
            guard = asyncio.create_task(hold(second, guard=True))
            attack = asyncio.create_task(hold(first, x=1, attackTap=True))
            try:
                block = await receive(first, lambda e: e["type"] == "state" and e["fighters"][1]["hp"] < 480)
                assert 470 <= block["fighters"][1]["hp"] < 480
                attack.cancel()
                guard.cancel()
                finish = block
                async with asyncio.timeout(55):
                    while finish.get("winner") is None:
                        hero, foe = finish["fighters"]
                        dx, dy = foe["x"] - hero["x"], foe["y"] - hero["y"]
                        await first.send_json({"type": "input",
                            "x": (1 if dx > 0 else -1) if abs(dx) > 62 else 0,
                            "y": (1 if dy > 0 else -1) if abs(dy) > 9 else 0,
                            "attackTap": abs(dx) < 114 and abs(dy) < 25})
                        finish = await receive(first, lambda e: e["type"] == "state")
                assert finish["winner"] == 0
                assert finish["fighters"][1]["hp"] == 0
                await receive(second, lambda e: e.get("winner") == 0)
                await second.close()
                await receive(first, lambda e: e["type"] == "left")
            finally:
                guard.cancel()
                attack.cancel()
                await asyncio.gather(guard, attack, return_exceptions=True)
    print("PASS two clients: room, movement, attack, guard, KO, disconnect")


if __name__ == "__main__":
    asyncio.run(run())
