const $ = id => document.getElementById(id);
const profiles = new Map();
const inputs = new Map();
const keys = {ArrowLeft:"left",a:"left",ArrowRight:"right",d:"right",ArrowUp:"up",w:"up",ArrowDown:"down",s:"down",j:"attack",k:"guard"};
const ctx = $("arena").getContext("2d");
let socket, state, slot, roomCode;
const invitation = new URL(location.href).searchParams.get("code");
if (invitation) $("code").value = invitation.slice(0,6);

try {
  const response = await fetch("/duel/characters");
  if (!response.ok) throw Error();
  for (const profile of await response.json()) {
    const option = new Option(profile.name, profile.id);
    $("fighter").append(option);
    for (const pose of Object.values(profile.poses)) {
      pose.image = new Image();
      pose.image.src = "/duel/art/" + pose.texture.split("/").pop();
    }
    profiles.set(profile.id, profile);
  }
} catch {
  $("status").textContent = "角色資料載入失敗，請重新整理。";
}

function connect(type) {
  if (!profiles.size || socket?.readyState < WebSocket.CLOSING) return;
  const code = $("code").value.trim().toUpperCase();
  if (type === "join" && !/^[A-Z2-9]{6}$/.test(code)) {
    $("status").textContent = "請輸入六碼房號。";
    return;
  }
  socket = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/duel/ws");
  $("status").textContent = "連線中…";
  socket.onopen = () => socket.send(JSON.stringify({type, character: $("fighter").value, code}));
  socket.onmessage = ({data}) => {
    const message = JSON.parse(data);
    if (message.type === "room") {
      slot = message.slot;
      roomCode = message.code;
      $("roomCode").textContent = "房號 " + roomCode;
      $("lobby").hidden = true;
      $("room").hidden = false;
      $("status").textContent = "等待對手加入…";
      draw();
    } else if (message.type === "state") {
      state = message;
      $("controls").hidden = $("keys").hidden = state.winner !== null;
      $("status").textContent = state.winner === null ? "剩餘 " + state.left + " 秒"
        : state.winner < 0 ? "平手" : state.winner === slot ? "你贏了" : "對手獲勝";
      draw();
    } else if (message.type === "error") {
      $("status").textContent = message.message;
      socket.close();
    } else if (message.type === "left") {
      $("status").textContent = "對手已離開。";
    }
  };
  socket.onclose = () => {
    inputs.clear();
    state = null;
    roomCode = null;
    $("room").hidden = true;
    $("controls").hidden = $("keys").hidden = true;
    $("lobby").hidden = false;
    if ($("status").textContent === "連線中…" || $("status").textContent.startsWith("剩餘") ||
        $("status").textContent.startsWith("等待")) $("status").textContent = "連線已結束。";
  };
  socket.onerror = () => $("status").textContent = "無法連線，請稍後再試。";
}

$("create").onclick = () => connect("create");
$("join").onclick = () => connect("join");
$("leave").onclick = () => socket?.close();
$("copy").onclick = async () => {
  const link = new URL(location.href);
  link.searchParams.set("code", roomCode);
  try {
    await navigator.clipboard.writeText(link.href);
    $("status").textContent = "邀請連結已複製。";
  } catch {
    $("status").textContent = "將畫面上的房號分享給朋友。";
  }
};

addEventListener("keydown", event => {
  if (!state || event.target instanceof HTMLInputElement || !keys[event.key]) return;
  event.preventDefault();
  inputs.set(event.code, keys[event.key]);
});
addEventListener("keyup", event => inputs.delete(event.code));
addEventListener("blur", () => inputs.clear());
document.addEventListener("visibilitychange", () => { if (document.hidden) inputs.clear(); });
for (const button of document.querySelectorAll("[data-key]")) {
  button.onpointerdown = event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    inputs.set(event.pointerId, button.dataset.key);
  };
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) {
    button.addEventListener(name, event => inputs.delete(event.pointerId));
  }
}
setInterval(() => {
  if (socket?.readyState !== WebSocket.OPEN || !state || state.winner !== null) return;
  const active = new Set(inputs.values());
  socket.send(JSON.stringify({type:"input", x:+active.has("right") - +active.has("left"),
    y:+active.has("down") - +active.has("up"), attack:active.has("attack"), guard:active.has("guard")}));
}, 33);

function draw() {
  ctx.fillStyle = "#0d1e2b";
  ctx.fillRect(0,0,960,500);
  ctx.fillStyle = "#1b3745";
  ctx.fillRect(0,259,960,241);
  ctx.strokeStyle = "#2e5360";
  for (let y=275; y<500; y+=27) {
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(960,y); ctx.stroke();
  }
  if (!state) return;
  for (const fighter of [...state.fighters].sort((a,b)=>a.y-b.y)) {
    const profile = profiles.get(fighter.character);
    const idle = profile.poses.idle;
    const pose = fighter.attack ? profile.poses.action : idle;
    const image = pose.image;
    const scale = 187 / (idle.image.naturalHeight || 840);
    ctx.fillStyle = "#09141bb0";
    ctx.beginPath(); ctx.ellipse(fighter.x,fighter.y,31,8,0,0,Math.PI*2); ctx.fill();
    if (image.complete && image.naturalWidth) {
      ctx.save();
      ctx.translate(fighter.x,fighter.y);
      ctx.scale(fighter.facing,1);
      ctx.drawImage(image,-pose.foot[0]*scale,-pose.foot[1]*scale,image.naturalWidth*scale,image.naturalHeight*scale);
      ctx.restore();
    }
    if (fighter.guard) {
      ctx.strokeStyle = "#7cead8";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(fighter.x,fighter.y-65,40,61,0,0,Math.PI*2); ctx.stroke();
    }
  }
  state.fighters.forEach((fighter,index) => {
    const profile = profiles.get(fighter.character);
    const x = index === 0 ? 38 : 652;
    ctx.fillStyle = "#091421";
    ctx.fillRect(x,46,270,13);
    ctx.fillStyle = profile.color;
    ctx.fillRect(index === 0 ? x : x+270*(1-fighter.hp/100),46,270*fighter.hp/100,13);
    ctx.font = "24px system-ui";
    ctx.fillText(profile.name + (index === slot ? " · 你" : ""),x,36);
  });
}
