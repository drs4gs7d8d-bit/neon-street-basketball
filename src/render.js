import {W, FLOOR, RIM_Y, HOOPS, ARC, PERFECT, DUNK_RANGE} from './game.js';
export const H = 520;
const COLORS = ['#00e5ff', '#ff2bd6'];

export function createRenderer(canvas) {
  const g = canvas.getContext('2d');
  let parts = [], trail = [], shake = 0, banner = null, flash = 0;

  const burst = (x, y, color, n = 30) => { for (let i = 0; i < n; i++) parts.push({x, y, color,
    vx: (Math.random() - 0.5) * 600, vy: (Math.random() - 0.8) * 600, life: 0.4 + Math.random() * 0.5}); };
  const say = (text, color) => banner = {text, color, t: 1.3};

  function event(e) {
    const c = COLORS[e.i] || '#ffd54a';
    if (e.type === 'score') { burst(e.x, e.y, c); say(e.points === 3 ? '三分！' : '进了！', c); }
    if (e.type === 'dunk') { burst(e.x, e.y, '#ffd54a', 70); say('暴扣！！', c); shake = 18; flash = 0.25; }
    if (e.type === 'block') { burst(e.x, e.y, '#fff', 45); say('盖帽！', c); shake = 14; flash = 0.2; }
    if (e.type === 'steal') { burst(e.x, e.y, c, 20); say('抢断！', c); }
    if (e.type === 'perfect') { burst(e.x, e.y, '#7dff6a', 20); say('完美出手', '#7dff6a'); }
    if (e.type === 'cross') burst(e.x, e.y, c, 12);
    if (e.type === 'fire') say('火热状态！', '#ff8a1f');
    if (e.type === 'golden') say('金球决胜！', '#ffd54a');
  }

  const line = (pts, color, width, glow = 0) => {
    g.strokeStyle = color; g.lineWidth = width; g.shadowColor = color; g.shadowBlur = glow;
    g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.shadowBlur = 0;
  };

  function court() {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b0624'); sky.addColorStop(1, '#2a0f4a');
    g.fillStyle = sky; g.fillRect(-30, -30, W + 60, H + 60);
    g.fillStyle = '#140a30';
    for (let i = 0; i < 12; i++) g.fillRect(i * 90 - 10, 220 - (i * 53) % 110, 70, 210 + (i * 53) % 110);
    g.fillStyle = '#1a1036'; g.fillRect(-30, FLOOR, W + 60, H - FLOOR + 30);
    line([[0, FLOOR], [W, FLOOR]], '#8a5cff', 4, 16);
    line([[W / 2, FLOOR], [W / 2, H]], '#8a5cff', 2, 8);
    HOOPS.forEach((x, i) => {
      const side = i ? -1 : 1, mark = x - side * ARC;
      line([[mark, FLOOR], [mark - side * 18, FLOOR + 40]], COLORS[i], 3, 10);
      line([[x + side * 45, FLOOR], [x + side * 45, RIM_Y - 30]], '#554a80', 8);
      line([[x + side * 28, RIM_Y - 70], [x + side * 28, RIM_Y + 15]], '#fff', 6, 10);
      line([[x - 24 * side, RIM_Y], [x + 28 * side, RIM_Y]], COLORS[i], 5, 18);
      for (let n = -20; n <= 20; n += 10) line([[x + n, RIM_Y], [x + n * 0.5, RIM_Y + 35]], '#ffffff88', 1);
    });
  }

  function figure(p, i, me, hasBall, time) {
    const c = COLORS[i], f = p.facing, x = p.x, y = p.y;
    const air = y < FLOOR - 3, run = p.moving && !air ? Math.sin(time * 14) * 16 : air ? 10 : 6;
    const crouch = p.charge >= 0 ? 8 : 0, lean = p.cross > 0 ? 18 * p.crossDir : p.dunk ? 10 * f : 0;
    const hip = [x, y - 45 + crouch], neck = [x + lean, y - 90 + crouch];
    if (p.hot) for (let n = 0; n < 2; n++) parts.push({x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 90, color: '#ff8a1f', vx: 0, vy: -100, life: 0.3});
    if (p.cross > 0) { g.globalAlpha = 0.3; line([[x - p.crossDir * 40, y - 45], [x - p.crossDir * 40, y - 90]], c, 14); g.globalAlpha = 1; }
    line([[x - run, y], hip, [x + run, y]], '#e8e4ff', 9);
    line([hip, neck], c, 18, 14);
    const shoulder = [neck[0], neck[1] + 8];
    const up = p.dunk || p.charge >= 0 || (air && !hasBall);
    const hand = up ? [x + f * 18, y - 128] : hasBall ? [x + f * 30, y - 45 + Math.max(0, Math.sin(p.dribble)) * 6] : [x + f * 26, y - 65];
    line([shoulder, hand], '#e8e4ff', 7);
    line([shoulder, [x - f * 20, y - (up ? 100 : 55)]], '#e8e4ff', 7);
    g.fillStyle = '#ffd9b3'; g.beginPath(); g.arc(neck[0], neck[1] - 17, 15, 0, 7); g.fill();
    line([[neck[0] - 13, neck[1] - 24], [neck[0] + 13, neck[1] - 24]], c, 6, 8);
    if (p.stun > 0) { g.fillStyle = '#ffd54a'; g.font = '20px sans-serif'; g.fillText('✦ ✦', x, y - 140); }
    if (i === me) { g.fillStyle = c; g.font = 'bold 15px sans-serif'; g.fillText('▼ 你', x, y - 155); }
    line([[x - 25, y + 12], [x - 25 + 50 * p.stamina, y + 12]], '#7dff6a', 4);
    if (p.charge >= 0) {
      const m = p.hot ? 0.05 : 0, at = v => [x - f * 42, y - 30 - v * 100];
      line([at(0), at(1)], '#ffffff33', 9);
      line([at(PERFECT[0] - m), at(PERFECT[1] + m)], '#7dff6a', 9, 10);
      line([at(p.charge), at(Math.min(1, p.charge + 0.02))], '#fff', 13, 10);
    }
  }

  function ball(b, hot) {
    trail.push({x: b.x, y: b.y}); if (trail.length > 12) trail.shift();
    const color = hot ? '#ff5a1f' : '#ffa63d';
    if (b.mode !== 'held') trail.forEach((t, i) => { g.globalAlpha = i / 24; g.fillStyle = color; g.beginPath(); g.arc(t.x, t.y, 4 + i, 0, 7); g.fill(); });
    g.globalAlpha = 1; g.shadowColor = color; g.shadowBlur = hot ? 35 : 14;
    g.fillStyle = color; g.beginPath(); g.arc(b.x, b.y, 14, 0, 7); g.fill(); g.shadowBlur = 0;
    line([[b.x - 14, b.y], [b.x + 14, b.y]], '#5a2a00', 2); line([[b.x, b.y - 14], [b.x, b.y + 14]], '#5a2a00', 2);
  }

  function draw(s, me, dt, time) {
    const scale = Math.min(canvas.width / W, canvas.height / H);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#05030f'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
    shake = Math.max(0, shake - dt * 45);
    g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    g.textAlign = 'center';
    court();
    s.players.forEach((p, i) => figure(p, i, me, s.ball.mode === 'held' && s.ball.owner === i, time));
    if (s.ball.mode !== 'dead') ball(s.ball, s.players[s.ball.mode === 'shot' ? s.ball.shooter : s.ball.owner]?.hot);
    parts = parts.filter(q => (q.life -= dt) > 0);
    for (const q of parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * dt; g.fillStyle = q.color; g.globalAlpha = Math.min(1, q.life * 2); g.fillRect(q.x - 3, q.y - 3, 6, 6); }
    g.globalAlpha = 1;
    if (flash > 0) { flash -= dt; g.fillStyle = `rgba(255,255,255,${Math.max(0, flash)})`; g.fillRect(0, 0, W, H); }

    g.font = 'bold 44px sans-serif';
    g.fillStyle = COLORS[0]; g.fillText(s.score[0], W / 2 - 90, 52);
    g.fillStyle = COLORS[1]; g.fillText(s.score[1], W / 2 + 90, 52);
    g.fillStyle = '#fff'; g.font = 'bold 28px sans-serif';
    const t = Math.ceil(s.clock);
    g.fillText(s.golden ? '金球' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, W / 2, 46);
    const mine = s.players[me];
    g.font = '15px sans-serif'; g.fillStyle = '#ffffffaa';
    g.fillText(`进攻${me ? '左' : '右'}边的篮筐`, W / 2, 75);
    if (s.ball.mode === 'held' && s.ball.owner === me && Math.abs(HOOPS[me] - mine.x) < DUNK_RANGE && !mine.dunk) {
      g.fillStyle = '#ffd54a'; g.font = 'bold 22px sans-serif'; g.fillText('可以扣篮！', mine.x, mine.y - 180);
    }
    if (banner && (banner.t -= dt) > 0) {
      g.font = `bold ${48 + Math.max(0, banner.t - 1) * 80}px sans-serif`;
      g.fillStyle = banner.color; g.shadowColor = banner.color; g.shadowBlur = 25; g.fillText(banner.text, W / 2, 140); g.shadowBlur = 0;
    }
  }
  return {draw, event};
}
