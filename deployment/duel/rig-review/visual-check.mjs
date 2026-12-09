const byId = id => document.getElementById(id);
const before = byId("before"), after = byId("after");
const videos = [before, after];
const position = byId("position");
const fps = 30;

function pause() {
  videos.forEach(video => video.pause());
}

function step(delta) {
  if (!videos.every(video => Number.isFinite(video.duration))) return;
  pause();
  const last = Math.ceil(Math.min(...videos.map(video => video.duration)) * fps) - 1;
  const frame = Math.min(last, Math.max(0, Math.floor(before.currentTime * fps + .001) + delta));
  videos.forEach(video => { video.currentTime = (frame + .25) / fps; });
}

byId("play").onclick = async () => {
  if (!videos.every(video => Number.isFinite(video.duration))) return;
  if (before.ended || after.ended) before.currentTime = 0;
  after.currentTime = before.currentTime;
  try {
    await Promise.all(videos.map(video => video.play()));
  } catch {
    pause();
    position.textContent = "影片無法播放";
  }
};
byId("pause").onclick = pause;
byId("normal").onclick = () => videos.forEach(video => { video.playbackRate = 1; });
byId("slow").onclick = () => videos.forEach(video => { video.playbackRate = .25; });
byId("back").onclick = () => step(-1);
byId("next").onclick = () => step(1);

function updatePosition() {
  position.textContent = `第 ${Math.floor(before.currentTime * fps + .001) + 1} 格`;
}
before.addEventListener("loadedmetadata", updatePosition);
before.addEventListener("seeked", updatePosition);
before.addEventListener("timeupdate", () => {
  updatePosition();
  if (!before.paused && !after.paused && Math.abs(after.currentTime - before.currentTime) > .09) {
    after.currentTime = before.currentTime;
  }
});
videos.forEach(video => video.addEventListener("ended", pause));

const descriptions = {
  "roster-effects":"五位研究員各施放三招。相同輸入、場景與鏡頭，並排檢查技能形體、方向與命中位置。",
  ground:"兩段影片採相同固定時間步進。格線為地面基準。影片展示現有角色素材的定位修正。",
  chapter2:"第二章六關，由左上至右下。兩側使用相同戰鬥輸入和鏡頭。",
  "stage-lawn":"相同實戰輸入與鏡頭，中畫質。左為原版，右為新增的光霧、空氣微粒和前景色帶。",
  "character-motion":"同一組九角色訓練輸入，依序移動、普攻、技能一、技能二與覺醒。畫面使用低畫質。"
};
byId("clip").onchange = ({target}) => {
  pause();
  const clip = target.value;
  if (!Object.hasOwn(descriptions,clip)) return;
  position.textContent = "載入影片";
  byId("clip-description").textContent = descriptions[clip];
  for (const [index,video] of videos.entries()) {
    video.src = `./evidence/${clip}-${index===0?"before":"after"}.mp4`;
  }
};
