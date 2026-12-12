import {test} from "node:test";
import assert from "node:assert/strict";
import {profiles} from "../deployment/duel/training/moves.mjs";
import {controlTheme,controlThemes,controlIcon} from "../deployment/duel/training/control-themes.mjs";
test("nine unique researcher themes each contain three distinct move emblems",()=>{
 const ids=["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"], icons=new Set(),frames=new Set();
 assert.equal(Object.keys(controlThemes).length,9);
 for(const id of ids){
  const theme=controlTheme(profiles[id]);assert.equal(theme.id,id);
  for(const color of [theme.light,theme.metal,theme.core])assert.match(color,/^#[a-f0-9]{6}$/i);
  assert.equal(theme.icons.length,3);frames.add(theme.shape);
  for(const [i,key] of ["skill1","skill2","awaken"].entries()){
   assert.ok(profiles[id].moves[key]);icons.add(theme.icons[i]);assert.match(controlIcon(theme.icons[i]),/<svg.*viewBox="0 0 64 64"/);
  }
 }
 assert.equal(icons.size,27);assert.equal(frames.size,9);
});
test("unknown profiles use safe neutral theme",()=>{
 for(const name of ["constructor","__proto__","toString","unknown"])assert.equal(controlTheme({name}).id,"neutral");
});
