import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"tools"))
from import_r03_attack1 import build_project
from import_animation import compile_clip


class R03ImportTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)
        for index in range(1,11):
            source = Image.new("RGBA",(768,768))
            draw = ImageDraw.Draw(source)
            draw.rectangle((180+index,90,600,703),fill=(30,40,70,255))
            draw.point((180+index,90),fill=(0,0,0,0))
            draw.point((290,100+index),fill=(255,255,255,255))
            source.save(self.directory/f"R03_attack1_{index:03}.png")
        tips={"R03_attack1_005.png":{"tip":[600,320]}}
        (self.directory/"anchors.json").write_text(json.dumps(tips))

    def pack(self):
        with contextlib.redirect_stdout(io.StringIO()):
            return build_project(self.directory)

    def test_preserves_source_ground_anchor_and_weapon_tip(self):
        data,pages = self.pack()
        clip,warnings = compile_clip(data,pages,620)
        self.assertEqual(len(clip["frames"]),10)
        self.assertTrue(all(max(page.size)<=2048 for page in pages))
        self.assertFalse(warnings)
        for frame in data["frames"]:
            self.assertEqual([a+b for a,b in zip(frame["anchors"]["foot"],frame["sourceOffset"])],[384,704])
        self.assertIn("weaponTip",clip["frames"][4])

    def test_rejects_identical_or_non_rgba_frames(self):
        first=self.directory/"R03_attack1_001.png"
        second=self.directory/"R03_attack1_002.png"
        second.write_bytes(first.read_bytes())
        with self.assertRaisesRegex(ValueError,"repeat"):
            self.pack()
        Image.new("RGB",(768,768)).save(second)
        with self.assertRaisesRegex(ValueError,"RGBA"):
            self.pack()


if __name__=="__main__":
    unittest.main()
