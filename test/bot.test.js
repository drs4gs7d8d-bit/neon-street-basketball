import test from 'node:test';
import assert from 'node:assert';
import {createGame, step} from '../src/game.js';
import {createBot, LEVELS} from '../src/bot.js';

const seeded = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
function match(level, seed, opponent) {
  const rng = seeded(seed), s = createGame(rng), bot = createBot(level, 1, rng);
  const other = opponent && createBot(opponent, 0, rng);
  const ev = [];
  for (let i = 0; i < 60 * 400 && !s.over; i++) { step(s, [other ? other(s, 1/60) : {}, bot(s, 1/60)], 1/60); ev.push(...s.events); }
  return {s, ev};
}

test('every level scores against an idle player and the game ends', () => {
  for (const level of Object.keys(LEVELS)) {
    const {s} = match(level, 7);
    assert.ok(s.over, level); assert.ok(s.score[1] >= 10, `${level} scored ${s.score[1]}`);
  }
});
test('hard bot steals and blocks', () => {
  const types = new Set([1, 2, 3, 4].flatMap(n => match('hard', n, 'normal').ev.map(e => e.type)));
  assert.ok(types.has('steal') && types.has('block'), [...types].join());
});
test('hard beats easy over several matches', () => {
  let hard = 0, easy = 0;
  for (let n = 1; n <= 8; n++) { const {s} = match('hard', n, 'easy'); hard += s.score[1]; easy += s.score[0]; }
  assert.ok(hard > easy * 1.2, `${hard} vs ${easy}`);
});
