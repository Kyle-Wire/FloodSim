// Preloaded into the probe's server (--import): no request leaves for any public Overpass server (overpass-api.de has
// banned this computer). Local extracts (FLOODSIM_OSM_DIR) and answers already in the server's cache still serve.
const real = globalThis.fetch;
globalThis.fetch = (u, o) => (/overpass/i.test(new URL(typeof u === 'string' ? u : u.url ?? u).hostname) ? Promise.reject(new Error('Overpass blocked by rt4/probe/no-overpass.mjs')) : real(u, o));
