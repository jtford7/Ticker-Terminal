import { cache } from './cache.js';

// Macro data changes slowly (monthly releases), but reuses the same 5-minute
// cache as everything else rather than introducing a second cache policy --
// harmless over-fetching, not incorrect.
//
// baseUrl defaults to '' (relative, browser-origin). scripts/scan.mjs passes
// the deployed app's absolute URL since it has no browser origin to resolve
// against.
export async function getMacroSnapshot(fredApiKey, baseUrl = '') {
  const key = `macro:snapshot`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const res = await fetch(`${baseUrl}/api/macro?apiKey=${encodeURIComponent(fredApiKey)}`);
  if (!res.ok) {
    throw new Error(`macro_http_${res.status}`);
  }
  const json = await res.json();
  cache.set(key, json);
  return json;
}
