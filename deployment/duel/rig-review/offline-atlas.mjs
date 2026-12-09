import { defaults } from "./skins.mjs";

export const offlineStates = ["Idle", "GuardLoop", "Attack1", "Attack2", "Attack3",
  "HeavyAttack", "Skill1", "Skill2", "Skill3", "HitLight", "HitHeavy", "Knockdown", "Defeat"];
export const offlineOutfits = Object.freeze({
  fu:Object.freeze({skin:"fu-field",weapon:"fu-unarmed",accessory:"default"}),
  xiang:defaults
});
const supported = new Set(Object.keys(offlineOutfits));
const books = new Map();
const heldStates = new Set(["Idle","GuardLoop","Defeat"]);

export function offlineSelection(character, selection) {
  return supported.has(character) &&
    Object.entries(offlineOutfits[character]).every(([key, id]) => selection?.[key] === id);
}

export async function loadOfflineAtlas(character) {
  if (!supported.has(character)) return null;
  if (!books.has(character)) {
    const url = new URL(`./offline/${character}.json`, import.meta.url);
    const loading = (async () => {
      const start = performance.now();
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Atlas manifest HTTP ${response.status}`);
      const book = await response.json();
      if (book.version !== 1 || book.character !== character || book.pages.length > 4) {
        throw new Error("Unsupported offline atlas manifest");
      }
      const fetched = performance.now();
      const pages = await Promise.all(book.pages.map(async name => {
        const image = new Image();
        image.src = new URL(name, url);
        await image.decode();
        if (image.width !== 1024 || image.height !== 1024) throw new Error("Invalid page size");
        return image;
      }));
      return { ...book, pages, manifestMs: fetched - start, pageLoadDecodeMs: performance.now() - fetched,
        bytes: pages.length * 1024 * 1024 * 4 };
    })().catch(error => {
      books.delete(character);
      throw error;
    });
    books.set(character, loading);
  }
  return books.get(character);
}

export function offlineFrame(book, fighter) {
  const clip = book?.clips[fighter.state];
  if (!clip || (clip.moveKey && clip.moveKey !== fighter.moveKey)) return null;
  const age = fighter.age ?? 0;
  const frame = clip.frames.find(frame => age >= frame.start && age < frame.end) ??
    (heldStates.has(fighter.state) && age >= clip.frames.at(-1)?.end ? clip.frames.at(-1) : null);
  return frame ? { ...frame, image: book.pages[frame.page] } : null;
}
