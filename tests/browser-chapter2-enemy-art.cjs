const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.CEM_TEST_URL || "http://localhost:3000";
const screenshots = process.env.CEM_HUD_SCREENSHOTS;

// Entry is the real /solo/ selector, not an asset contact sheet or "visualHarmony=1" preview.
(async () => {
  const browser = await chromium.launch({args:["--no-sandbox"], executablePath:process.env.CHROMIUM_PATH});
  try {
    if (screenshots) fs.mkdirSync(screenshots, {recursive:true});
    for (const [mode, search] of [["default", ""], ["rollback", "?visualHarmony=0"]]) {
      const page = await browser.newPage({viewport:{width:844,height:390}, hasTouch:true, isMobile:true});
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("response", response => {
        if (response.status() >= 400 && new URL(response.url()).pathname.startsWith("/duel/art/chapter2/enemies/")) {
          errors.push(`${response.status()} ${response.url()}`);
        }
      });
      // Fixture pre-unlocks stages on this disposable profile. Stage launch still uses the real UI.
      await page.addInitScript(() => localStorage.setItem("cem.campaign.progress.v2", JSON.stringify({
        version:2, ch1Cleared:true, ch2UnlockedStage:5
      })));
      const audited = new Set();
      let waves = 0, rendered = 0;
      for (let stage = 0; stage < 5; stage++) {
        await page.goto(base + "/solo/" + search);
        await page.locator("#campaign-confirm").click();
        await page.locator("#tab-ch2").click();
        await page.locator("#ch2-stage-grid .ch2-card").nth(stage).click();
        assert.match(await page.locator("#create").textContent(), new RegExp(`2-${stage+1}`));
        await page.locator("#create").click();
        await page.waitForFunction(stage => window.__cemEngine3?.game?.chapter === 2 &&
          window.__cemEngine3.game.soloStageIndex === stage, stage);
        const waveManifest = await page.evaluate(async (stage) => {
          const { CH2_STAGES, CH2_ENEMIES } = await import("/duel/ui/training/chapter2-data.mjs");
          const { game, camera } = window.__cemEngine3;
          const records = window.__cemEnemyArtAudit = {};
          const patched = new WeakSet(), original = camera.fighterAnimation;
          // The production draw loop calls this method and adds image quads. Observe its
          // actual source before render grading can wrap it in an offscreen canvas.
          camera.fighterAnimation = function (fighter) {
            const anim = original.call(this, fighter);
            if (fighter.enemyArt?.startsWith("chapter2/enemies/") && !patched.has(anim)) {
              const emit = anim.emitCharacterQuads;
              anim.emitCharacterQuads = function (args) {
                const length = args.outCommands.length;
                const pose = emit.call(this, args);
                if (args.outCommands.length > length && args.outCommands[length].image === this.enemyImage) {
                  const f = args.f;
                  records[`${game.soloWaveIndex}:${f.slot}`] = {
                    id:f.id, art:f.enemyArt, path:new URL(this.enemyImage.src).pathname,
                    width:this.enemyImage.naturalWidth, height:this.enemyImage.naturalHeight, pose:pose?.pose
                  };
                }
                return pose;
              };
              patched.add(anim);
            }
            return anim;
          };
          return CH2_STAGES[stage].waves.map(w => w.enemies.flatMap(([id, count]) =>
            Array.from({length:count}, () => ({id, art:CH2_ENEMIES[id].assetRef+".webp"}))));
        }, stage);

        for (const [wave, expected] of waveManifest.entries()) {
          await page.waitForFunction(({wave, expected}) => {
            const {game} = window.__cemEngine3;
            return game.soloWaveIndex === wave && expected.every((e, i) => {
              const row = window.__cemEnemyArtAudit[`${wave}:${i+1}`];
              return row?.id === e.id && row.width > 0 && row.height > 0;
            });
          }, {wave, expected}, {timeout:12000});
          const actual = await page.evaluate(({wave, n}) =>
            Array.from({length:n}, (_, i) => window.__cemEnemyArtAudit[`${wave}:${i+1}`]), {wave, n:expected.length});
          for (const [i, actor] of actual.entries()) {
            assert.equal(actor.id, expected[i].id);
            assert.equal(actor.art, expected[i].art);
            assert.match(actor.art, /^chapter2\/enemies\/redraw-[a-z-]+\.webp$/);
            const expectedArt=mode==="default" && actor.art==="chapter2/enemies/redraw-bamboo-imp.webp"
              ? "chapter2/enemies/harmony-bamboo-imp.webp" : actor.art;
            assert.equal(actor.path, "/duel/art/" + expectedArt);
            assert.equal(actor.pose, "enemy");
            assert.ok(actor.width >= 250 && actor.height >= 220, JSON.stringify(actor));
            audited.add(actor.id);
            rendered++;
          }
          waves++;
          if (wave === waveManifest.length - 1 && screenshots) {
            await page.screenshot({path:path.join(screenshots, `enemy-roster-${mode}-2-${stage+1}.png`)});
          }
          // QA fixture advances only a wave after observing its actual rendered actors.
          if (wave < waveManifest.length - 1) await page.evaluate(() => {
            const {players} = window.__cemEngine3.game;
            players[0].hp = players[0].maxHp;
            for (const foe of players.slice(1)) foe.hp = 0;
          });
        }
        console.log(`PASS ${mode} 2-${stage+1}: ${[...new Set(waveManifest.flatMap(w => w.map(x => x.id)))].join(", ")}`);
      }
      assert.equal(waves,18);
      assert.equal(audited.size,18);
      assert.deepEqual(errors,[]);
      console.log(`PASS ${mode}: ${audited.size} enemies, ${waves} waves, ${rendered} actual illustrated sprite instances at 844×390`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
