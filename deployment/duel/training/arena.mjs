// Shared world coordinates for local, authoritative duel and AI. Spawn points
// stay in the original central courtyard so opening attacks still connect.
export const bounds = Object.freeze({minX:-144, maxX:1104, minY:222, maxY:534});
export const cornered = x => x < bounds.minX + 90 || x > bounds.maxX - 90;
