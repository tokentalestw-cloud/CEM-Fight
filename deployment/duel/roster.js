import {showModel} from "./astra/showcase.mjs";
import {depthPreview} from "./training/depth.mjs";
import {faceTile} from "./training/portrait.mjs";
const $ = id => document.getElementById(id);
const asset = path => "/duel/art/" + path.split("/").pop();
let selected;
function pose(id) {
  if (!selected) return;
  $("pose").src = asset(selected.poses[id].texture);
  showModel($("pose"),selected.id,id==="action"?"Attack1":null);
  $("pose").alt = selected.name + (id === "idle" ? "待機" : "招式");
  for (const key of ["idle","action"]) $(key).setAttribute("aria-pressed", String(key === id));
}
for (const id of ["idle","action"]) $(id).onclick = () => pose(id);
try {
  const response = await fetch("/duel/characters");
  if (!response.ok) throw Error();
  const params = new URLSearchParams(location.search);
  let initial;
  for (const profile of await response.json()) {
    const button = document.createElement("button");
    button.style.setProperty("--tone",profile.color);
    button.append(faceTile(profile.id,profile.color),profile.name);
    button.title = profile.number + " " + profile.role;
    button.onclick = () => {
      selected = profile;
      const profilePanel=document.querySelector(".profile");
      profilePanel.querySelector(".researcher-face")?.remove();
      if(depthPreview){
        profilePanel.prepend(faceTile(profile.id,profile.color));
      }
      $("number").textContent = profile.number;
      $("name").textContent = profile.name;
      $("role").textContent = profile.role;
      document.body.style.setProperty("--accent", profile.color);
      for (const card of $("roster").children) card.setAttribute("aria-pressed", String(card === button));
      pose("idle");
    };
    $("roster").append(button);
    if (profile.id === params.get("fighter")) initial = button;
  }
  (initial ?? $("roster").firstElementChild)?.click();
  if (params.get("grip")==="1" && selected?.id==="xiang") $("figure-grip")?.click();
  else if (params.get("detail") === "1") $("figure-zoom")?.click();
} catch {
  $("status").textContent = "角色資料載入失敗，請重新整理。";
}
