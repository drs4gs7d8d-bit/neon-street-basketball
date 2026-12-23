let ac;
export function unlock() {
  const A = window.AudioContext || window.webkitAudioContext;
  if (A) { ac ||= new A(); ac.resume(); }
}
function tone(freq, to, dur, type = 'square', vol = 0.12, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), v = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur);
}
const SOUNDS = {
  score: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.15, 'square', 0.1, i * 0.08)),
  dunk: () => { tone(200, 40, 0.5, 'sawtooth', 0.3); SOUNDS.score(); },
  block: () => tone(300, 60, 0.25, 'sawtooth', 0.25),
  steal: () => tone(600, 1200, 0.12),
  cross: () => tone(400, 800, 0.08, 'triangle'),
  jump: () => tone(200, 400, 0.1, 'triangle'),
  rim: () => tone(180, 120, 0.15, 'triangle', 0.25),
  perfect: () => tone(900, 1500, 0.2, 'sine', 0.2),
  fire: () => tone(100, 900, 0.6, 'sawtooth'),
  over: () => tone(400, 100, 1),
};
export const play = type => SOUNDS[type]?.();
