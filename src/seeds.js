// Increment when generation rules or their order change.
export const generatorVersion = 1;

/** A separate deterministic stream for each layer or placed object.
 * @param {string} seed @param {string} layer */
export function randomStream(seed, layer) {
  let state = 2166136261;
  for (const char of [generatorVersion, seed, layer].join(":")) {
    state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  }
  // Mulberry32. All state changes use 32-bit integer arithmetic.
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ (state >>> 15), 1 | state);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {URLSearchParams} params */
export function courseSeeds(params) {
  const version = params.get("generatorVersion");
  if (version !== null && version !== String(generatorVersion))
    throw new RangeError("Tätä rataversiota ei tueta.");
  /** @param {string} key */
  function read(key) {
    const value = params.get(key);
    if (value === null) return String(crypto.getRandomValues(new Uint32Array(1))[0]);
    if (!/^\d{1,20}$/.test(value))
      throw new RangeError("Siemenluvun tulee sisältää 1–20 numeroa.");
    return value;
  }
  return { mapSeed: read("mapSeed"), courseSeed: read("courseSeed"), generatorVersion };
}

/** @param {URL} url @param {ReturnType<typeof courseSeeds>} seeds */
export function courseLink(url, seeds) {
  const link = new URL(url.pathname, url.origin);
  for (const [key, value] of Object.entries(seeds))
    link.searchParams.set(key, String(value));
  return link.href;
}
