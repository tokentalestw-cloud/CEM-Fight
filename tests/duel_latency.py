"""Live WebSocket regression; latency readings are diagnostic, not WAN guarantees."""
import asyncio
import os
import time
import aiohttp

BASE = os.getenv("CEM_TEST_URL", "http://localhost:3000")

async def until(ws, predicate):
    async with asyncio.timeout(10):
        while True:
            packet = await ws.receive_json()
            if predicate(packet):
                return packet

async def probe(ws, ident):
    start = time.monotonic()
    await ws.send_json({"type": "ping", "id": ident})
    await until(ws, lambda p: p.get("type") == "pong" and p.get("id") == ident)
    return round((time.monotonic() - start) * 1000, 2)

async def run():
    async with aiohttp.ClientSession() as session:
        async with session.ws_connect(BASE + "/duel/ws") as a, session.ws_connect(BASE + "/duel/ws") as b:
            await a.send_json({"type": "create", "character": "fu"})
            room = await until(a, lambda p: p.get("type") == "room")
            await b.send_json({"type": "join", "character": "xiang", "code": room["code"]})
            await until(b, lambda p: p.get("type") == "room")
            first, second = await asyncio.gather(*(until(ws, lambda p: p.get("type") == "state") for ws in (a,b)))
            assert first.get("sharedCore") and second.get("sharedCore")
            rtts = await asyncio.gather(probe(a, 101), probe(b, 102))
            start_x = first["fighters"][0]["x"]
            await a.send_json({"type": "input", "x": 1})
            states = await asyncio.gather(*(until(ws, lambda p: p.get("type") == "state" and p["fighters"][0]["x"] > start_x) for ws in (a,b)))
            assert all(p["fighters"][0]["x"] > start_x for p in states)
            print("PASS: both peers received pong and authoritative movement; local RTT ms:", rtts)

if __name__ == "__main__":
    asyncio.run(run())
