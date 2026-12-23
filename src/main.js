import {createGame, step} from './game.js';
import {createRenderer} from './render.js';
import {createInput} from './input.js';
import {host, join} from './net.js';
import {unlock, play} from './audio.js';
import {createBot} from './bot.js';

const $ = id => document.getElementById(id);
const canvas = $('game'), renderer = createRenderer(canvas);
const input = createInput($('stick'), document.querySelectorAll('[data-key]'));
const resize = () => { canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio; };
addEventListener('resize', resize); resize();

let link, me = 0, state, queue, remote, events, lastSent, sendIn, running = false, last = 0, level = null, bot = null;

const status = text => $('status').textContent = text;
const show = id => ['menu', 'end'].forEach(n => $(n).hidden = n !== id);
const fx = list => list.forEach(e => { renderer.event(e); play(e.type); });

function begin() {
  me === 0 && (state = createGame());
  bot = level && createBot(level);
  queue = []; remote = {}; events = []; lastSent = ''; sendIn = 0; running = true;
  show(); $('pad').hidden = false;
}

function finish(title, again) {
  $('pad').hidden = true; $('title').textContent = title; $('again').hidden = !again; show('end');
}
const result = () => finish(`${state.score[me] > state.score[1 - me] ? '你赢了！🏆' : '你输了'}  ${state.score[me]} : ${state.score[1 - me]}`, true);

const handlers = {
  open(l) { link = l; begin(); },
  data(d) {
    if (me === 0) {
      if (d.input) queue.push(d.input);
      if (d.again && state.over) { begin(); }
    } else if (d.state) {
      if (!running || state?.over && !d.state.over) begin();
      state = d.state; fx(d.events);
      if (state.over && $('end').hidden) result();
    }
  },
  close() { running = false; finish('对方断线了，本局结束', false); },
  fail(msg) { status(msg); $('buttons').hidden = false; },
  code(code) {
    const url = new URL(location.href); url.searchParams.set('room', code);
    status(`房间号 ${code}，等朋友加入…`);
    $('share').hidden = false;
    $('share').onclick = () => {
      if (navigator.share) navigator.share({title: '来打球', url: url.href}).catch(() => {});
      else navigator.clipboard?.writeText(url.href).then(() => status(`链接已复制。房间号 ${code}`));
    };
  },
};

function enter() {
  unlock();
  document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  $('buttons').hidden = true;
}
document.querySelectorAll('[data-level]').forEach(el => el.onclick = () => {
  enter(); me = 0; level = el.dataset.level; link = {send() {}}; begin();
});
$('create').onclick = () => { enter(); me = 0; status('正在开房…'); host(handlers); };
$('join').onclick = () => {
  const code = $('code').value.trim();
  if (!/^\d{4}$/.test(code)) return status('请输入 4 位房间号');
  enter(); me = 1; status('正在连接…'); join(code, handlers);
};
$('again').onclick = () => { if (me === 0) begin(); else link.send({again: true}); };
$('code').value = new URLSearchParams(location.search).get('room')?.slice(0, 4) || '';

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (running && me === 0 && !state.over) {
    if (bot) remote = bot(state, dt);
    else if (queue.length) remote = queue.shift();
    step(state, [input.read(), remote], dt);
    fx(state.events); events.push(...state.events);
    sendIn -= dt;
    if (sendIn <= 0 || state.over) { link.send({state, events}); events = []; sendIn = 1 / 30; }
    if (state.over) result();
  } else if (running && me === 1 && state && !state.over) {
    const mine = input.read(), text = JSON.stringify(mine);
    if (text !== lastSent) { link.send({input: mine}); lastSent = text; }
  }
  if (state) renderer.draw(state, me, dt, now / 1000);
}
requestAnimationFrame(frame);
