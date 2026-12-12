// CEM Fight — Campaign Save & Unlock Progress Manager (Backward-Compatible)
// Preserves Chapter 1 progress, tracks Chapter 2 stage unlocks/clears, and reserves Chapter 3 hook.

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
    ch3Unlocked: false // Reserved hook for future Chapter 3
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
      ch3Unlocked: Boolean(parsed.ch3Unlocked)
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
