/**
 * Cross-platform identity for tracks, artists and albums.
 *
 * The same song shows up differently per platform:
 *   Spotify  "Blinding Lights - Remastered 2020" by "The Weeknd, Rosalía"
 *   NetEase  "Blinding Lights" by "The Weeknd / Rosalía"
 *   Apple    "Blinding Lights (feat. Rosalía)" by "The Weeknd & Rosalía"
 * These helpers fold such variants onto one key so plays can be summed across
 * sources. Keys are for matching only — never display them.
 */

const ARTIST_SEPARATORS = /\s*(?:,|\/|&|、|;|＆|\bx\b|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b)\s*/i;

/** Parenthetical / dash suffixes that don't change which song it is. */
const VERSION_NOISE =
  /\b(?:remaster(?:ed)?(?:\s+\d{4})?|\d{4}\s+remaster(?:ed)?|feat\.?|ft\.?|featuring|with|from\b.*|radio edit|single version|album version|mono|stereo|explicit|clean|deluxe(?: edition)?|bonus track)\b/i;

function baseNormalize(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’“”"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Strip "(feat. X)", "[Remastered 2011]", " - Radio Edit" style noise from a title. */
export function normalizeTitle(title: string): string {
  let out = baseNormalize(title);
  // Bracketed parts that are only version noise: "(feat. x)", "[remastered]", "（live）" stays.
  out = out.replace(/\s*[([（【]([^)\]）】]*)[)\]）】]/g, (whole, inner: string) =>
    VERSION_NOISE.test(inner) ? '' : whole
  );
  // Dash suffixes: "song - remastered 2011", "song – radio edit"
  out = out.replace(/\s+[-–—]\s+(.*)$/, (whole, tail: string) => (VERSION_NOISE.test(tail) ? '' : whole));
  return out.replace(/\s+/g, ' ').trim();
}

/** All credited artists, normalized, in credit order. */
export function splitArtists(artistName: string): string[] {
  return baseNormalize(artistName)
    .split(ARTIST_SEPARATORS)
    .map((a) => a.trim())
    .filter(Boolean);
}

export function primaryArtist(artistName: string): string {
  return splitArtists(artistName)[0] ?? baseNormalize(artistName);
}

export function normalizeArtistKey(artistName: string): string {
  return baseNormalize(artistName);
}

export function normalizeTrackKey(trackName: string, artistName: string): string {
  return `${normalizeTitle(trackName)}::${primaryArtist(artistName)}`;
}

export function normalizeAlbumKey(albumName: string, artistName: string): string {
  return `${normalizeTitle(albumName)}::${primaryArtist(artistName)}`;
}

/** Normalized keys of every artist name that appears on its own (not as a joint credit string). */
export function soloArtistKeys(items: Iterable<{ artistName: string }>): Set<string> {
  const keys = new Set<string>();
  for (const item of items) keys.add(normalizeArtistKey(item.artistName));
  return keys;
}

/**
 * Artists a play is credited to in the artist ranking. A joint credit such as
 * "Charlie Puth & Jung Kook" is split only when every part also appears on its
 * own in the data, so names like "Simon & Garfunkel" or "伍佰 & China Blue" stay whole.
 */
export function creditedArtists(artistName: string, soloKeys: Set<string>): string[] {
  const parts = artistName
    .normalize('NFKC')
    .split(ARTIST_SEPARATORS)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return [artistName];
  const unique = [...new Map(parts.map((p) => [normalizeArtistKey(p), p])).values()];
  return parts.every((p) => soloKeys.has(normalizeArtistKey(p))) ? unique : [artistName];
}
