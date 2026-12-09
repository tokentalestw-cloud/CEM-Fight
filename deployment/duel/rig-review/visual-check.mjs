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
