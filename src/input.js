const KEYS = {ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyD: 'right', KeyJ: 'shoot', KeyK: 'block', KeyL: 'steal', KeyI: 'cross', Space: 'sprint'};
const NAMES = ['left', 'right', 'shoot', 'block', 'steal', 'cross', 'sprint'];

export function createInput(stick, buttons) {
  const held = {}, tapped = {};
  const set = (k, on) => { held[k] = on; if (on) tapped[k] = true; };
  addEventListener('keydown', e => { if (KEYS[e.code] && e.target.tagName !== 'INPUT') { e.preventDefault(); if (!e.repeat) set(KEYS[e.code], true); } });
  addEventListener('keyup', e => KEYS[e.code] && set(KEYS[e.code], false));
  addEventListener('blur', () => NAMES.forEach(k => held[k] = false));

  for (const el of buttons) {
    const k = el.dataset.key, on = v => e => { e.preventDefault(); set(k, v); el.classList.toggle('on', v); };
    el.addEventListener('pointerdown', on(true));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, on(false));
  }

  const knob = stick.firstElementChild;
  let id = null;
  const move = e => {
    if (e.pointerId !== id) return;
    const r = stick.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), max = r.width / 2;
    held.left = dx < -12; held.right = dx > 12;
    knob.style.transform = `translateX(${Math.max(-max, Math.min(max, dx))}px)`;
  };
  stick.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; stick.setPointerCapture(id); move(e); });
  stick.addEventListener('pointermove', move);
  const stop = e => { if (e.pointerId !== id) return; id = null; held.left = held.right = false; knob.style.transform = ''; };
  stick.addEventListener('pointerup', stop); stick.addEventListener('pointercancel', stop);

  // A tap shorter than one frame still reads as pressed once.
  return {read() {
    const out = {};
    for (const k of NAMES) { out[k] = !!(held[k] || tapped[k]); tapped[k] = false; }
    return out;
  }};
}
