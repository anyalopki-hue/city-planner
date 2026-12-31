import { isDay } from "./dates";
import type { Day } from "./types";
/** What one person shows another: a name, a date and one brightness. Nothing else is ever put into the code. */
export interface Light { name: string; date: Day; light: number }
const HEAD = "LIGHT-";
export function writeLight(l: Light) { const bytes = new TextEncoder().encode(JSON.stringify([l.name.trim().slice(0, 24), l.date, Math.round(l.light * 100)])); return HEAD + btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, ""); }
export function readLight(text: string): Light | null {
  const m = /LIGHT-([A-Za-z0-9_-]+)/.exec(text); if (!m) return null;
  try { const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]!.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)))) as unknown; if (!Array.isArray(raw)) return null; const [name, date, n] = raw as unknown[]; return typeof name === "string" && name.trim() && name.length <= 24 && isDay(date) && typeof n === "number" && n >= 0 && n <= 100 ? { name: name.trim(), date, light: n / 100 } : null; } catch { return null; }
}
