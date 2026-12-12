import {resultSummary} from "./battle-results.mjs";

const shapes=Object.freeze({
  win:"M8 21h8m-4-4v4M7 3h10v6a5 5 0 0 1-10 0V3Zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4",
  loss:"M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-3-8 6-6m0 6L9 8",
  draw:"M12 2 22 12 12 22 2 12 12 2Zm-3 8h6m-6 4h6",
  time:"M12 6v6l4 2m5-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  health:"M20.8 8.6c0 4.3-8.8 10-8.8 10S3.2 12.9 3.2 8.6C3.2 4.5 8 3.4 12 7c4-3.6 8.8-2.5 8.8 1.6Z",
  target:"M12 3v4m0 10v4M3 12h4m10 0h4M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM12 12h.01",
  combo:"m13 3-8 11h6l-1 7 9-11h-6l1-7Z"
});
const titleText=Object.freeze({win:"作戰勝利",draw:"平手",loss:"作戰失敗"});
const svgNS="http://www.w3.org/2000/svg";

function emblem(document,key){
  const svg=document.createElementNS(svgNS,"svg");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("class","result-icon");
  svg.setAttribute("aria-hidden","true");
  svg.setAttribute("focusable","false");
  const path=document.createElementNS(svgNS,"path");
  path.setAttribute("d",shapes[key]);
  path.setAttribute("fill","none");
  path.setAttribute("stroke","currentColor");
  path.setAttribute("stroke-width","1.75");
  path.setAttribute("stroke-linecap","round");
  path.setAttribute("stroke-linejoin","round");
  svg.append(path);
  return svg;
}

export function renderBattleResult(root,{outcome,hero,context,name,stats,duel}){
  const document=root.ownerDocument;
  const find=(selector)=>root.querySelector(selector);
  root.dataset.outcome=outcome;
  find("#result-context").textContent=[context,name].filter(Boolean).join(" · ");
  find("#result-title").textContent=titleText[outcome];
  find("#result-emblem").replaceChildren(emblem(document,outcome));
  find("#result-stats").replaceChildren(...resultSummary(outcome,hero,stats,{duel}).map(([icon,label,value])=>{
    const cell=document.createElement("div");
    cell.className="result-stat";
    const caption=document.createElement("small");
    caption.textContent=label;
    const number=document.createElement("strong");
    number.textContent=String(value);
    cell.append(emblem(document,icon),caption,number);
    return cell;
  }));
}
