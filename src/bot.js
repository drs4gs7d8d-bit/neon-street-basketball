import {HOOPS, FLOOR, DUNK_RANGE} from './game.js';

// think: seconds of hesitation after getting the ball; aim: release timing error; block/steal: how often it defends
export const LEVELS = {
  easy:   {think: 0.9, aim: 0.2,  block: 0.15, steal: 0.3},
  normal: {think: 0.45, aim: 0.11, block: 0.45, steal: 1},
  hard:   {think: 0.15, aim: 0.05, block: 0.8,  steal: 2.5},
};

export function createBot(level, me = 1, rng = Math.random) {
  const L = LEVELS[level], hoop = HOOPS[me], toward = me ? -1 : 1;
  let plan = null, jumpAt = null, wasThreat = false;

  return (s, dt) => {
    const p = s.players[me], o = s.players[1 - me], b = s.ball, out = {};
    const walk = (x, slack = 12) => { if (p.x < x - slack) out.right = true; else if (p.x > x + slack) out.left = true; };

    // Decide once per enemy attempt whether to go for the block.
    const threat = o.charge >= 0 || !!o.dunk;
    if (threat && !wasThreat) jumpAt = rng() < L.block ? {charge: 0.45 + rng() * 0.15, dunk: 0.2 + rng() * 0.15} : null;
    wasThreat = threat;

    if (b.mode === 'held' && b.owner === me) {
      plan ||= {wait: L.think, dist: rng() < 0.45 ? DUNK_RANGE - 30 : 260 + rng() * 260,
        aim: 0.7 + (rng() * 2 - 1) * L.aim};
      if (p.charge >= 0) { if (p.charge < plan.aim) out.shoot = true; return out; }
      if (p.dunk || s.pause > 0) return out;
      if ((plan.wait -= dt) > 0) return out;
      const dist = Math.abs(hoop - p.x);
      if (dist <= Math.max(plan.dist, DUNK_RANGE - 10)) { out.shoot = !p.prev.shoot; return out; }
      walk(hoop - toward * plan.dist, 0);
      out.sprint = true;
      const gap = (o.x - p.x) * toward;
      if (gap > 0 && gap < 90 && p.crossCd <= 0 && !p.prev.cross) out.cross = true;
      return out;
    }
    plan = null;

    if (b.mode === 'held') {
      walk(o.x - toward * 55); // stay between the ball handler and their hoop
      out.sprint = Math.abs(o.x - p.x) > 180;
      if (jumpAt && (o.charge >= jumpAt.charge || o.dunk?.t >= jumpAt.dunk) && p.y >= FLOOR) { out.block = true; jumpAt = null; }
      const low = Math.sin(o.dribble) > 0.6 && Math.abs(o.x - p.x) < 70 && o.safe <= 0 && o.cross <= 0 && o.charge < 0 && !o.dunk;
      if (low && !p.prev.steal && rng() < L.steal * dt * 3) out.steal = true;
    } else if (b.mode === 'loose') {
      walk(b.x); out.sprint = true;
    } else if (b.mode === 'shot') {
      walk(HOOPS[b.shooter] - (b.shooter ? -1 : 1) * 90);
    }
    return out;
  };
}
