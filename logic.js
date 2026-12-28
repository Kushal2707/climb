// Pure functions: no screen or storage code here, so they are easy to read and test.

export const CAMPS = [
  { at: 100, name: 'Base Camp' },
  { at: 250, name: 'Cloud Point' },
  { at: 500, name: 'The Summit' },
];
export const SUMMIT = CAMPS[CAMPS.length - 1].at;

/** Local date as YYYY-MM-DD */
export function dayKey(date = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

/** A "comeback" means at least one full day was missed. */
export function isComeback(lastDay, today = dayKey()) {
  return Boolean(lastDay) && daysBetween(lastDay, today) >= 2;
}

const MOVES = {
  squat: { id: 'squat', name: 'Chair squats', how: 'Sit back to a chair, touch it lightly, stand up.', camera: true },
  wall: { id: 'wall', name: 'Wall push-ups', how: 'Hands on a wall, bend your elbows, push back.' },
  bridge: { id: 'bridge', name: 'Glute bridges', how: 'Lie down, knees bent, lift your hips, lower slowly.' },
  march: { id: 'march', name: 'March in place', how: 'Lift one knee, then the other. Each knee is one rep.' },
};

/** Builds today's workout from the answers given at the start. */
export function buildPlan({ level, minutes }, comeback = false) {
  if (comeback) return [{ ...MOVES.march, reps: 20 }, { ...MOVES.squat, reps: 5 }];
  const reps = { new: 6, some: 10, back: 8 }[level] ?? 6;
  const rounds = minutes >= 15 ? 3 : minutes >= 10 ? 2 : 1;
  const plan = [];
  for (let r = 0; r < rounds; r++) {
    plan.push({ ...MOVES.squat, reps }, { ...MOVES.wall, reps });
    plan.push(r % 2 ? { ...MOVES.march, reps: reps * 2 } : { ...MOVES.bridge, reps });
  }
  return plan;
}

/** 1 rep = 1 metre. Comeback reps count double. */
export const metresFor = (reps, comeback) => reps * (comeback ? 2 : 1);

/**
 * Thigh height compared with shin height on screen. About 1 when standing, near 0 when sitting.
 * Works facing the camera or sideways, because the hips drop towards the knees in both.
 * y grows downwards, as in camera images.
 */
export function squatDepth(hip, knee, ankle) {
  const shin = ankle.y - knee.y;
  return shin > 0 ? (knee.y - hip.y) / shin : 1;
}

/** Counts one rep each time the hips drop (below 0.65) and come back up (above 0.85). */
export function createRepCounter() {
  let down = false;
  const count = depth => {
    if (depth < 0.65) down = true;
    else if (depth > 0.85 && down) { down = false; return true; }
    return false;
  };
  count.isDown = () => down;
  return count;
}

/* ---------- Invite links: squad progress travels inside the link, no server ---------- */

const clean = m => ({
  id: String(m.id).slice(0, 20),
  name: String(m.name).slice(0, 16),
  metres: Math.min(Math.max(Math.floor(Number(m.metres)) || 0, 0), 100000),
  last: /^\d{4}-\d{2}-\d{2}$/.test(m.last) ? m.last : '',
});

export function encodeInvite(squad, members) {
  const bytes = new TextEncoder().encode(JSON.stringify({ squad, members: members.map(clean) }));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeInvite(code) {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    if (!data.squad || !Array.isArray(data.members)) return null;
    return { squad: String(data.squad).slice(0, 20), members: data.members.slice(0, 12).map(clean) };
  } catch { return null; }
}

/** Keeps the highest total seen for each friend, so an old link never removes progress. */
export function mergeMembers(current, incoming, myId) {
  const byId = new Map(current.map(m => [m.id, m]));
  for (const m of incoming) {
    if (m.id === myId) continue;
    const old = byId.get(m.id);
    if (!old || m.metres >= old.metres) byId.set(m.id, m);
  }
  return [...byId.values()];
}
