// CEM Fight — Campaign Save & Unlock Progress Manager (Backward-Compatible)
// Keep existing chapter saves while unlocking Miaoli and Taichung in sequence.

import {TAICHUNG} from './taichung.mjs';
import {MIAOLI} from './miaoli.mjs';
import {CH2_STAGES} from "./chapter2-data.mjs";

const STORAGE_KEY = "cem.campaign.progress.v2";

function defaultState() {
  return {
    version: 2,
    ch1Cleared: false,
    ch1ClearedStages: [],
    ch2UnlockedStage: 0, // 0..5 index in CH2_STAGES
    ch2ClearedStages: [], // stage IDs e.g. ["ch2_stage01"]
    ch2Completed: false,
    ch3Unlocked:false, ch3ClearedStages:[],ch4ClearedStages:[]
  };
}

export function loadCampaignProgress(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  const base = defaultState();
  if (!storage) return base;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      // Backward compatibility: if legacy ch1 clear flag exists, carry it over
      if (storage.getItem("cem.ch1.cleared") === "true") {
        base.ch1Cleared = true;
      }
      return base;
    }
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ch1Cleared: Boolean(parsed.ch1Cleared),
      ch1ClearedStages: Array.isArray(parsed.ch1ClearedStages) ? [...new Set(parsed.ch1ClearedStages.filter(i=>Number.isInteger(i)&&i>=0&&i<6))] : [],
      ch2UnlockedStage: Math.max(0, Math.min(CH2_STAGES.length - 1, Number(parsed.ch2UnlockedStage) || 0)),
      ch2ClearedStages: Array.isArray(parsed.ch2ClearedStages)
        ? [...new Set(parsed.ch2ClearedStages.filter(id => typeof id === "string"))]
        : [],
      ch2Completed: Boolean(parsed.ch2Completed),
      ch4ClearedStages: TAICHUNG.filter(s=>Array.isArray(parsed.ch4ClearedStages)&&parsed.ch4ClearedStages.includes(s.id)).map(s=>s.id),
      ch3Unlocked: Boolean(parsed.ch3Unlocked||parsed.ch2Completed),
      ch3ClearedStages: MIAOLI.filter(s=>Array.isArray(parsed.ch3ClearedStages)&&parsed.ch3ClearedStages.includes(s.id)).map(s=>s.id)
    };
  } catch {
    return base;
  }
}

export function saveCampaignProgress(state, storage = typeof localStorage !== "undefined" ? localStorage : null) {
  if (!storage) return state;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
  return state;
}

export function markChapter1Cleared(storage) {
  const state = loadCampaignProgress(storage);
  state.ch1Cleared = true;
  return saveCampaignProgress(state, storage);
}

export function markChapter1StageCleared(index, storage) {
  const state=loadCampaignProgress(storage);
  if(Number.isInteger(index)&&index>=0&&index<6&&!state.ch1ClearedStages.includes(index))state.ch1ClearedStages.push(index);
  return saveCampaignProgress(state,storage);
}

export function isChapter1StageUnlocked(index, progress) {
  return Number.isInteger(index)&&index>=0&&index<6&&(index===0||Boolean(progress?.ch1Cleared)||progress?.ch1ClearedStages?.includes(index-1)||progress?.ch1ClearedStages?.includes(index));
}

export function markChapter2StageCleared(stageId, storage) {
  const state = loadCampaignProgress(storage);
  const idx = CH2_STAGES.findIndex(s => s.id === stageId);
  if (idx < 0) return state;
  if (!state.ch2ClearedStages.includes(stageId)) {
    state.ch2ClearedStages.push(stageId);
  }
  if (idx + 1 < CH2_STAGES.length && state.ch2UnlockedStage < idx + 1) {
    state.ch2UnlockedStage = idx + 1;
  }
  if (idx === CH2_STAGES.length - 1) {
    state.ch2Completed = true;
    state.ch3Unlocked = true;
  }
  return saveCampaignProgress(state, storage);
}

export function isChapter2StageUnlocked(stageIndex, progress, betaDebug = false) {
  if (betaDebug) return true;
  if (stageIndex <= 0) return true; // 2-1 is accessible in Beta (and after Ch1 in full flow)
  return stageIndex <= (progress?.ch2UnlockedStage ?? 0) || Boolean(progress?.ch2Completed);
}

export function isBetaDebugEnabled(search = typeof location !== "undefined" ? location.search : "") {
  try {
    const params = new URLSearchParams(search);
    return params.get("betaDebug") === "1" || params.get("ch2debug") === "1";
  } catch {
    return false;
  }
}

export function isMiaoliUnlocked(i,progress){
  return !!MIAOLI[i] && progress.ch3Unlocked && MIAOLI.slice(0,i).every(s=>progress.ch3ClearedStages.includes(s.id));
}
export function clearMiaoli(id,storage){
  const p=loadCampaignProgress(storage);
  if(isMiaoliUnlocked(MIAOLI.findIndex(s=>s.id===id),p)&&!p.ch3ClearedStages.includes(id)){
    p.ch3ClearedStages.push(id);
    saveCampaignProgress(p,storage);
  }
  return p;
}

export function isTaichungUnlocked(i,p){
  return !!TAICHUNG[i] && p.ch3Unlocked && MIAOLI.every(s=>p.ch3ClearedStages.includes(s.id))
    && TAICHUNG.slice(0,i).every(s=>p.ch4ClearedStages.includes(s.id));
}
export function clearTaichung(id,storage){
  const p=loadCampaignProgress(storage);
  if(isTaichungUnlocked(TAICHUNG.findIndex(s=>s.id===id),p)&&!p.ch4ClearedStages.includes(id)){
    p.ch4ClearedStages.push(id);
    saveCampaignProgress(p,storage);
  }
  return p;
}
