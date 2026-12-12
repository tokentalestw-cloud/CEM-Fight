import asyncio
import unittest
from deployment.server import SnapshotSender

class FakeSocket:
    def __init__(self, blocked=False):
        self.closed = False
        self.sent = []
        self.entered = asyncio.Event()
        self.release = asyncio.Event()
        if not blocked:
            self.release.set()

    async def send_json(self, state):
        self.entered.set()
        await self.release.wait()
        self.sent.append(state)

    async def close(self):
        self.closed = True

def packet(tick):
    return {"tick": tick, "events": [{"tick": tick}]}

class SnapshotTests(unittest.IsolatedAsyncioTestCase):
    async def test_slow_peer_does_not_block_fast_peer(self):
        slow, fast = FakeSocket(True), FakeSocket()
        a, b = SnapshotSender(slow), SnapshotSender(fast)
        a.offer(packet(1))
        await asyncio.wait_for(slow.entered.wait(), .1)
        for tick in range(2, 5):
            a.offer(packet(tick))
            b.offer(packet(tick))
        await asyncio.wait_for(b.task, .1)
        self.assertEqual(fast.sent[-1]["tick"], 4)
        self.assertEqual(fast.sent[-1]["events"], [{"tick": i} for i in range(2, 5)])
        self.assertEqual(slow.sent, [])
        slow.release.set()
        await asyncio.wait_for(a.task, .1)
        self.assertEqual([p["tick"] for p in slow.sent], [1, 4])
        self.assertEqual(slow.sent[-1]["events"], [{"tick": i} for i in range(2, 5)])

    async def test_timeout_isolated(self):
        slow, fast = FakeSocket(True), FakeSocket()
        a, b = SnapshotSender(slow), SnapshotSender(fast)
        a.offer(packet(1))
        b.offer(packet(1))
        await asyncio.wait_for(b.task, .1)
        await asyncio.wait_for(a.task, .5)
        self.assertTrue(slow.closed)
        self.assertFalse(fast.closed)
        self.assertEqual(fast.sent, [packet(1)])

    async def test_backlog_bound(self):
        socket = FakeSocket(True)
        sender = SnapshotSender(socket)
        sender.offer(packet(0))
        await asyncio.wait_for(socket.entered.wait(), .1)
        for i in range(1, 258):
            sender.offer(packet(i))
        await asyncio.wait_for(sender.task, .5)
        self.assertTrue(socket.closed)
        self.assertTrue(sender.stopped)
        self.assertIsNone(sender.pending)

    async def test_stop_cancels_old_connection(self):
        socket = FakeSocket(True)
        sender = SnapshotSender(socket)
        sender.offer(packet(1))
        await asyncio.wait_for(socket.entered.wait(), .1)
        sender.offer(packet(2))
        sender.stop()
        await asyncio.gather(sender.task, return_exceptions=True)
        sender.offer(packet(3))
        self.assertIsNone(sender.pending)
        self.assertEqual(socket.sent, [])

if __name__ == "__main__":
    unittest.main()
