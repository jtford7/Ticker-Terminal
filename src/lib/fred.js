import { cache } from './cache.js';

// Macro data changes slowly (monthly releases), but reuses the same 5-minute
// cache as everything else rather than introducing a second cache policy --
// harmless over-fetching, not incorrect.
export async function getMacroSnapshot(fredApiKey) {
  const key = `macro:snapshot`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const res = await fetch(`/api/macro?apiKey=${encodeURIComponent(fredApiKey)}`);
  if (!res.ok) {
    throw new Error(`macro_http_${res.status}`);
  }
  const json = await res.json();
  cache.set(key, json);
  return json;
}
