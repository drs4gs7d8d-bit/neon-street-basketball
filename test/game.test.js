import test from 'node:test';
import assert from 'node:assert';
import {createGame, step, HOOPS, FLOOR} from '../src/game.js';

const idle = {};
const run = (s, a = idle, b = idle, t = 1, dt = 1/60) => { const ev = []; for (let i = 0; i < Math.round(t/dt); i++) { step(s, [a, b], dt); ev.push(...s.events); } return ev; };
const fresh = () => { const s = createGame(() => 0.99); s.pause = 0; s.ball.owner = 0; return s; };
const shoot = (s, hold) => [...run(s, {shoot:true}, idle, hold), ...run(s, idle, idle, 2)];

test('perfect release from outside the arc scores 3', () => {
  const s = fresh(); s.players[0].x = 300; s.players[1].x = 100;
  shoot(s, 0.63); assert.equal(s.score[0], 3);
});
test('perfect release inside the arc scores 2 and gives opponent the ball', () => {
  const s = fresh(); s.players[0].x = 650; s.players[1].x = 100;
  shoot(s, 0.63); assert.equal(s.score[0], 2); assert.equal(s.ball.owner, 1);
});
test('badly timed shot misses', () => {
  const s = fresh(); s.players[0].x = 300; s.players[1].x = 100;
  shoot(s, 0.1); assert.equal(s.score[0], 0);
});
test('shooting next to the hoop dunks', () => {
  const s = fresh(); s.players[0].x = HOOPS[0] - 80; s.players[1].x = 100;
  const ev = [...run(s, {shoot:true}, idle, 0.1), ...run(s, idle, idle, 1)];
  assert.ok(ev.some(e => e.type === 'dunk')); assert.equal(s.score[0], 2);
});
test('a well timed jump blocks the shot', () => {
  const s = fresh(); s.players[0].x = 300; s.players[1].x = 345;
  run(s, {shoot:true}, idle, 0.45);
  run(s, {shoot:true}, {block:true}, 0.18);
  const ev = run(s, idle, {block:true}, 0.5);
  assert.ok(ev.some(e => e.type === 'block')); assert.equal(s.score[0], 0);
});
test('steal succeeds when the dribble is low, fails with stun when high', () => {
  for (const [phase, owner] of [[Math.PI/2, 1], [0, 0]]) {
    const s = fresh(); s.players[0].x = 500; s.players[1].x = 550; s.players[0].dribble = phase;
    step(s, [idle, {steal:true}], 1/600);
    assert.equal(s.ball.owner, owner);
    assert.equal(s.players[1].stun > 0, owner === 0);
  }
});
test('crossover cannot be stolen', () => {
  const s = fresh(); s.players[0].x = 500; s.players[1].x = 550;
  step(s, [{cross:true}, idle], 1/600); s.players[0].dribble = Math.PI/2;
  step(s, [{cross:true}, {steal:true}], 1/600);
  assert.equal(s.ball.owner, 0);
});
test('three makes in a row sets on fire, opponent score clears it', () => {
  const s = fresh();
  for (let i = 0; i < 3; i++) { s.pause = 0; s.ball = {...s.ball, mode:'held', owner:0}; s.players[0].x = 300; s.players[1].x = 100; shoot(s, 0.63); }
  assert.ok(s.players[0].hot);
  s.pause = 0; s.ball = {...s.ball, mode:'held', owner:1}; s.players[1].x = 700; s.players[0].x = 900;
  run(s, idle, {shoot:true}, 0.63); run(s, idle, idle, 2);
  assert.ok(!s.players[0].hot);
});
test('clock end: tie goes to golden ball, lead ends the game', () => {
  const tie = fresh(); tie.clock = 0.01; run(tie, idle, idle, 0.1);
  assert.ok(tie.golden && !tie.over);
  const lead = fresh(); lead.score = [4, 2]; lead.clock = 0.01; run(lead, idle, idle, 0.1);
  assert.ok(lead.over);
});
test('shot in the air at the buzzer still counts', () => {
  const s = fresh(); s.players[0].x = 300; s.players[1].x = 100;
  run(s, {shoot:true}, idle, 0.63); s.clock = 0.05; run(s, idle, idle, 2);
  assert.equal(s.score[0], 3); assert.ok(s.over);
});
test('loose ball is always recovered', () => {
  const s = fresh(); s.players[0].x = 300; s.players[1].x = 100;
  shoot(s, 0.1); run(s, idle, idle, 6);
  assert.notEqual(s.ball.owner, -1);
});
