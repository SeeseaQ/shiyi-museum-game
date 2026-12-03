// 存档：极简，只记进度与选择
const KEY = 'shiyi-v2-save';
const V = 1;

export const fresh = () => ({ v: V, scene: 1, done: [], flags: {}, ended: false, t0: Date.now() });

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s || s.v !== V || typeof s.scene !== 'number') return null;
    if (!Array.isArray(s.done)) return null;
    return { ...fresh(), ...s };
  } catch { return null; }
}

export function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

export function clear() {
  try { localStorage.removeItem(KEY); } catch {}
}
