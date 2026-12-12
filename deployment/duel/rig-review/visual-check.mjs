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
const pilotLabels = {
  min:["阿民","記憶迴放","回溯座標","殘響重演"],
  wei:["薇薇","雷光突進","連鎖雷矛","引雷風暴"],
  yun:["小雲","分子爆珠","解構凝膠","分子渦爆"],
  chi:["小綺","磁浮飛刃","磁極牽引","巨掌擒摔"],
  sheng:["阿盛","盾鋒衝撞","反擊壁壘","巨盾堡壘"],
  fu:["福哥","炎拳","炎衝","火龍"],
  xiang:["阿祥","穿斬","浮空刃","天穹萬刃"],
  xuan:["小萱","植偶","棘地","盤根"],
  qi:["阿棋","晶牢","晶壁","鎖晶"]
};
const pilotStages = new Set();
const rolloutClips = { "harmony-rollout-stage-tour":"兩章十二關巡覽" };
for (const [id,[name]] of Object.entries(pilotLabels)) rolloutClips["harmony-rollout-"+id]=name;
for (const [key,name] of Object.entries(rolloutClips)) {
  pilotStages.add(key);
  byId("harmony-rollout-options").append(new Option(name,key));
  descriptions[key] = name + "｜同一組遊戲輸入、相同相機位置，右側是舞台光影與素材整合版。";
}
for (const id of ["fu","xiang","xuan"]) {
  const [name] = pilotLabels[id];
  const key = "harmony-" + id;
  pilotStages.add(key);
  byId("harmony-options").append(new Option(name + " · 竹塹古城", key));
  descriptions[key] = name + "｜第一、第二技能與大絕。相同鏡頭和輸入，右側使用新版場景、敵人與接地光影。";
}
const polish41Clips={"harmony-41-stage-tour":"兩章十二關巡覽"};
for(const [id,[name]] of Object.entries(pilotLabels)) polish41Clips["harmony-41-"+id]=name;
for(const [key,name] of Object.entries(polish41Clips)){
  pilotStages.add(key);
  byId("harmony-41-options").append(new Option(name,key));
  descriptions[key]=name+"｜左側 4.0，右側 4.1，同一組遊戲輸入與相機。";
}
const pilots = {};
const pilotNumbers={min:"r07",wei:"r08",yun:"r09",chi:"r06",sheng:"r02",fu:"r01",xiang:"r03",xuan:"r05",qi:"r04"};
for (const [id,[name,...skills]] of Object.entries(pilotLabels)) {
  if(["sheng","chi","min","wei","yun"].includes(id))continue;
  for (const [index,key] of ["skill1","skill2","awaken"].entries()) {
    const value = `pilot-${id}-${key}`;
    pilots[value] = id;
    descriptions[value] = `${name}｜${skills[index]}。兩側使用相同戰鬥指令與鏡頭。`;
    byId("pilot-options").append(new Option(`${name} · ${skills[index]}`,value));
    const motionValue=`motion-${id}-${key}`;
    pilots[motionValue]=id;
    descriptions[motionValue]=`${name}｜${skills[index]} 動態試作。兩側使用相同戰鬥指令、圖集與鏡頭。`;
    byId("motion-options").append(new Option(`${name} · ${skills[index]}`,motionValue));
    const polishValue=`polish-${id}-${key}`;
    pilots[polishValue]=id;
    descriptions[polishValue]=`${name}｜${skills[index]} 出手與命中。相同戰鬥指令與鏡頭，左舊右新。`;
    byId("polish-options").append(new Option(`${name} · ${skills[index]}`,polishValue));
  }
}

for(const [number,id] of [["r05","xuan"],["r04","qi"],["r03","xiang"],["r01","fu"],["r02","sheng"],["r06","chi"],["r07-r09","min"],["r07-r09","wei"],["r07-r09","yun"]]){
  for(const [index,key] of ["skill1","skill2","awaken"].entries()){
    const value=`${number}-production-${id}-${key}`;
    const [name,...skills]=pilotLabels[id];
    pilots[value]=id;
    descriptions[value]=`${name}｜${skills[index]}。同場景、同出招，左舊右新。`;
    byId("production-options").append(new Option(`${name} · ${skills[index]}`,value));
  }
}

function selectClip(clip) {
  pause();
  if (!Object.hasOwn(descriptions,clip)) return;
  const training=byId("pilot-training");
  const stagePilot = pilotStages.has(clip);
  training.hidden = !stagePilot && !pilots[clip];
  training.textContent = stagePilot ? "試玩竹塹古城" : "進入該角色訓練場";
  if (stagePilot) training.href = "/solo/?chapter=2&visualHarmony="+(clip.startsWith("harmony-41-") ? "41" : "1");
  else if(pilots[clip]){
    const id=pilots[clip];
    training.href=/^(motion|polish|r0[123456]-production|r07-r09-production)-/.test(clip) ? `/training/?${pilotNumbers[id]}rig=1&pilotMotion=1` : `/training/?p1=${id}`;
  }
  position.textContent = "載入影片";
  byId("clip-description").textContent = descriptions[clip];
  for (const [index,video] of videos.entries()) {
    video.src = `./evidence/${clip}-${index===0?"before":"after"}.mp4`;
  }
}
const selector=byId("clip");
selector.onchange=()=>selectClip(selector.value);
const requested=new URLSearchParams(location.search).get("clip");
if (Object.hasOwn(descriptions,requested)) {
  selector.value=requested;
  selectClip(requested);
}
