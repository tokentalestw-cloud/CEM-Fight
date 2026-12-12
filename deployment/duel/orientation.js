const portrait = matchMedia("(orientation: portrait) and (pointer: coarse)");
const gate = document.createElement("section");
gate.className = "rotate-gate";
gate.innerHTML = `<div><span aria-hidden="true">↻</span><h2>請將手機橫置</h2><p>橫置後會自動進入遊戲。若畫面未轉動，請關閉手機的直向鎖定。</p><button>嘗試切換橫向</button></div>`;
gate.setAttribute("aria-label", "橫向遊玩提示");
document.body.append(gate);

function update() {
  const rotate = portrait.matches;
  document.body.classList.toggle("portrait-blocked", rotate);
  document.querySelector("main").inert = rotate;
  if (rotate) window.dispatchEvent(new Event("cem-portrait"));
}
portrait.addEventListener("change", update);
update();

async function requestLandscape() {
  if (!screen.orientation?.lock) return;
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
    await screen.orientation.lock("landscape");
  } catch {
    update();
  }
}
const button = gate.querySelector("button");
button.hidden = !screen.orientation?.lock;
button.addEventListener("click", requestLandscape);
// Installed standalone web apps may allow rotation without a gesture.
if (matchMedia("(display-mode: standalone)").matches) {
  screen.orientation?.lock?.("landscape").catch(() => {});
}

// Keep the optional art pass active through menu navigation without persisting it.
const artMode=new URLSearchParams(location.search).get("visualHarmony");
if (["41","60"].includes(artMode)) {
  for (const link of document.querySelectorAll('a[href^="/"]')) {
    const url=new URL(link.href);
    if (url.origin===location.origin && ["/","/solo/","/alpha/","/training/","/duel/","/characters/"].includes(url.pathname)) {
      url.searchParams.set("visualHarmony",artMode);
      link.href=url.href;
    }
  }
}
