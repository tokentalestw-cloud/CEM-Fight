// Shared world coordinates for local, authoritative duel and AI. Spawn points
// stay in the original central courtyard so opening attacks still connect.
export const bounds = Object.freeze({minX:-288, maxX:1248, minY:130, maxY:658});
export const cornered = x => x < bounds.minX + 90 || x > bounds.maxX - 90;
