export const W = 1000, FLOOR = 430, RIM_Y = 200, HOOPS = [930, 70], ARC = 420, DUNK_RANGE = 140;
export const PERFECT = [0.62, 0.78];
const G = 1600, SPEED = 260, CHARGE = 0.9;

const player = (x, facing) => ({x, y: FLOOR, vy: 0, facing, dribble: 0, charge: -1, stun: 0, cross: 0, crossCd: 0,
  stealCd: 0, safe: 0, stamina: 1, streak: 0, hot: false, dunk: null, prev: {}, moving: 0});

export function createGame(rng = Math.random) {
  const s = {players: [player(350, 1), player(650, -1)], score: [0, 0], clock: 120, golden: false, over: false,
    pause: 1.2, slow: 0, events: [], ball: {x: 500, y: 100, vx: 0, vy: 0, mode: 'held', owner: 0, t: 0}};
  Object.defineProperty(s, 'rng', {value: rng});
  return s;
}

const emit = (s, type, extra) => s.events.push({type, ...extra});
const give = (s, i) => { Object.assign(s.ball, {mode: 'held', owner: i}); s.players[i].safe = 0.8; };

function reset(s, owner) {
  s.players.forEach((p, i) => Object.assign(p, {x: i ? 650 : 350, y: FLOOR, vy: 0, facing: i ? -1 : 1, charge: -1, stun: 0, cross: 0, dunk: null}));
  give(s, owner);
  s.pause = 1.2;
}

function score(s, i, points, dunk) {
  s.score[i] += points;
  const p = s.players[i], o = s.players[1 - i];
  p.streak++; o.streak = 0; o.hot = false;
  if (p.streak >= 3 && !p.hot) { p.hot = true; emit(s, 'fire', {i}); }
  emit(s, dunk ? 'dunk' : 'score', {i, points, x: HOOPS[i], y: RIM_Y});
  if (s.golden || s.clock <= 0 && s.score[0] !== s.score[1]) return end(s);
  reset(s, 1 - i);
  if (s.clock <= 0) golden(s);
}

const golden = s => { s.golden = true; s.clock = 0; emit(s, 'golden'); };
function end(s) { s.over = true; s.ball.mode = 'dead'; s.ball.owner = -1; emit(s, 'over'); }

function loose(s, vx, vy) { Object.assign(s.ball, {mode: 'loose', owner: -1, vx, vy, t: 0}); }

function release(s, i) {
  const p = s.players[i], power = p.charge, hoop = HOOPS[i];
  p.charge = -1;
  const dist = Math.abs(hoop - p.x);
  const margin = p.hot ? 0.05 : 0;
  const perfect = power >= PERFECT[0] - margin && power <= PERFECT[1] + margin;
  const chance = Math.max(0, 0.75 - Math.abs(power - 0.7) * 2 - Math.max(0, dist - ARC) / 900);
  const make = perfect || s.rng() > 1 - chance;
  if (p.y >= FLOOR) p.vy = -330;
  const x0 = p.x + p.facing * 18, y0 = p.y - 135;
  Object.assign(s.ball, {mode: 'shot', owner: -1, shooter: i, x: x0, y: y0, x0, y0, t: 0, make,
    points: dist > ARC ? 3 : 2, dur: 0.6 + dist / 1200,
    x1: make ? hoop : hoop + (s.rng() < 0.5 ? -30 : 30), y1: RIM_Y});
  if (perfect) emit(s, 'perfect', {i, x: p.x, y: p.y - 170});
}

function startDunk(s, i) {
  const p = s.players[i];
  p.dunk = {t: 0, x0: p.x, y0: p.y};
  p.facing = i ? -1 : 1;
}

function updatePlayer(s, i, input, dt) {
  const p = s.players[i], o = s.players[1 - i], b = s.ball;
  const has = b.mode === 'held' && b.owner === i;
  const pressed = k => input[k] && !p.prev[k];
  for (const k of ['stun', 'cross', 'crossCd', 'stealCd', 'safe']) p[k] = Math.max(0, p[k] - dt);
  if (has) p.dribble = (p.dribble + dt * 9) % (Math.PI * 2);

  if (p.dunk) {
    const d = p.dunk; d.t += dt;
    const k = Math.min(1, d.t / 0.6), tx = HOOPS[i] - p.facing * 25;
    p.x = d.x0 + (tx - d.x0) * k;
    p.y = d.y0 + (RIM_Y + 100 - d.y0) * k - Math.sin(k * Math.PI) * 70;
    if (k >= 1) { p.dunk = null; p.vy = 0; if (b.owner === i) score(s, i, 2, true); }
    p.prev = {...input};
    return;
  }

  let dir = 0;
  if (p.stun <= 0) {
    dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (has && pressed('shoot')) {
      if (Math.abs(HOOPS[i] - p.x) < DUNK_RANGE) { startDunk(s, i); p.prev = {...input}; return; }
      p.charge = 0; p.facing = i ? -1 : 1;
    }
    if (p.charge >= 0) {
      if (!has) p.charge = -1;
      else if (input.shoot) p.charge = Math.min(1, p.charge + dt / CHARGE);
      else release(s, i);
    }
    if (has && pressed('cross') && p.crossCd <= 0 && p.charge < 0) {
      p.cross = 0.25; p.crossCd = 1.2; p.crossDir = dir || p.facing; emit(s, 'cross', {i, x: p.x, y: p.y});
    }
    if (!has && pressed('block') && p.y >= FLOOR) { p.vy = -640; emit(s, 'jump', {i}); }
    if (!has && pressed('steal') && p.stealCd <= 0 && p.y >= FLOOR) {
      p.stealCd = 0.6;
      const reach = b.mode === 'held' && b.owner === 1 - i && !o.dunk && Math.abs(o.x - p.x) < 75;
      // sin(dribble) near 1 means the ball is down by the floor
      if (reach && o.cross <= 0 && o.safe <= 0 && o.charge < 0 && Math.sin(o.dribble) > 0.5) {
        give(s, i); emit(s, 'steal', {i, x: o.x, y: FLOOR - 40});
      } else p.stun = 0.45;
    }
  }

  const sprint = input.sprint && dir && p.stamina > 0.05 && p.charge < 0;
  p.stamina = Math.max(0, Math.min(1, p.stamina + dt * (sprint ? -0.45 : 0.25)));
  p.moving = p.charge >= 0 ? 0 : dir;
  if (p.cross > 0) p.x += p.crossDir * 620 * dt;
  else if (p.charge < 0) p.x += dir * SPEED * (sprint ? 1.6 : 1) * dt;
  if (dir && p.charge < 0) p.facing = dir;
  else if (!dir && !has) p.facing = o.x >= p.x ? 1 : -1;

  p.vy += G * dt; p.y += p.vy * dt;
  if (p.y >= FLOOR) { p.y = FLOOR; p.vy = 0; }
  p.x = Math.max(40, Math.min(W - 40, p.x));
  p.prev = {...input};
}

function updateBall(s, dt) {
  const b = s.ball;
  if (b.mode === 'held') {
    const p = s.players[b.owner];
    if (p.dunk) { b.x = p.x + p.facing * 25; b.y = p.y - 130; }
    else if (p.charge >= 0) { b.x = p.x + p.facing * 18; b.y = p.y - 135; }
    else { b.x = p.x + p.facing * 30; b.y = p.y - 14 - (1 - Math.max(0, Math.sin(p.dribble))) * 48; }
    if (p.dunk) tryBlock(s, b.owner);
    return;
  }
  if (b.mode === 'shot') {
    b.t += dt;
    const k = Math.min(1, b.t / b.dur);
    b.x = b.x0 + (b.x1 - b.x0) * k;
    b.y = b.y0 + (b.y1 - b.y0) * k - 4 * 150 * k * (1 - k);
    if (b.t < 0.45 && tryBlock(s, b.shooter)) return;
    if (k >= 1) {
      if (b.make) score(s, b.shooter, b.points, false);
      else { emit(s, 'rim', {x: b.x, y: b.y}); loose(s, (s.rng() - 0.5) * 500, -300); }
    }
    return;
  }
  if (b.mode !== 'loose') return;
  b.t += dt;
  b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < 20 || b.x > W - 20) { b.x = Math.max(20, Math.min(W - 20, b.x)); b.vx *= -0.8; }
  if (b.y > FLOOR - 14) { b.y = FLOOR - 14; b.vy *= -0.7; b.vx *= 0.85; if (Math.abs(b.vy) < 60) b.vy = 0; }
  if (b.t > 0.25) {
    const near = s.players.map((p, i) => ({i, d: Math.hypot(p.x - b.x, p.y - 60 - b.y), p}))
      .filter(c => c.p.stun <= 0 && c.d < 75).sort((a, c) => a.d - c.d)[0];
    if (near) give(s, near.i);
    else if (b.t > 5) give(s, Math.abs(s.players[0].x - b.x) <= Math.abs(s.players[1].x - b.x) ? 0 : 1); // nobody chased it
  }
}

function tryBlock(s, shooter) {
  const i = 1 - shooter, d = s.players[i], b = s.ball;
  if (d.y > FLOOR - 25 || d.stun > 0) return false;
  if (Math.hypot(d.x + d.facing * 15 - b.x, d.y - 125 - b.y) > 72) return false;
  const a = s.players[shooter];
  a.dunk = null; a.charge = -1; a.stun = 0.4;
  loose(s, (i ? 1 : -1) * 420, -150);
  emit(s, 'block', {i, x: b.x, y: b.y});
  return true;
}

export function step(s, inputs, dt) {
  s.events = [];
  if (s.over) return;
  if (s.slow > 0) { s.slow -= dt; dt *= 0.35; }
  if (s.pause > 0) { s.pause -= dt; s.players.forEach((p, i) => p.prev = {...inputs[i]}); updateBall(s, 0); return; }
  if (!s.golden) s.clock = Math.max(0, s.clock - dt);
  s.players.forEach((_, i) => { if (!s.over && s.pause <= 0) updatePlayer(s, i, inputs[i], dt); });
  if (s.over || s.pause > 0) return;

  const [a, c] = s.players;
  const gap = c.x - a.x;
  if (Math.abs(gap) < 44 && a.cross <= 0 && c.cross <= 0 && !a.dunk && !c.dunk && a.y >= FLOOR && c.y >= FLOOR) {
    const push = (44 - Math.abs(gap)) / 2 * (gap < 0 ? -1 : 1);
    a.x -= push; c.x += push;
  }
  updateBall(s, dt);
  if (s.events.some(e => e.type === 'dunk' || e.type === 'block')) s.slow = 0.5;

  const live = s.ball.mode === 'shot' || s.players.some(p => p.dunk);
  if (!s.over && !s.golden && s.clock <= 0 && !live) {
    if (s.score[0] === s.score[1]) golden(s); else end(s);
  }
}
