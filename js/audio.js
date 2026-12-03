// 全合成音频：无外部文件，无网络依赖
let ctx = null;
let master = null;
let drone = null;

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  return true;
}

export function unlock() {
  if (!ensure()) return;
  if (ctx.state === 'suspended') ctx.resume();
}

/* 静音：只动总增益，不动各音源 */
let muted = false;
export const isMuted = () => muted;
export function mute(on) {
  muted = !!on;
  if (!ensure()) return;
  master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.04);
  try { localStorage.setItem('shiyi-mute', muted ? '1' : '0'); } catch {}
}
export function restoreMute() {
  try { muted = localStorage.getItem('shiyi-mute') === '1'; } catch {}
  return muted;
}
restoreMute();

/** 钟声：基频 + 非谐泛音，指数衰减。kind: 'center' | 'side' */
export function bell(kind = 'center') {
  if (!ensure()) return;
  const base = kind === 'center' ? 261.63 : 311.13; // C4 / 降E4，差三度
  const t = ctx.currentTime;
  const partials = [
    [1, 0.42, 3.4],
    [2.76, 0.16, 2.2],
    [5.4, 0.08, 1.4],
    [8.9, 0.035, 0.9],
  ];
  partials.forEach(([mul, amp, dur]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = base * mul;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  });
  // 起振的撞击噪声
  const n = ctx.createBufferSource();
  const buf = ctx.createBuffer(1, 2048, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6);
  n.buffer = buf;
  const ng = ctx.createGain();
  ng.gain.value = 0.12;
  n.connect(ng); ng.connect(master);
  n.start(t);
}

/** 轻提示音 */
export function tick(freq = 880, amp = 0.05, dur = 0.18) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(amp, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

/** 摩擦声：研墨用。strength 跟转速走，转得急墨声就重 */
export function rub(strength = 0.6) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const k = Math.max(0.25, Math.min(1, strength));
  const n = ctx.createBufferSource();
  const buf = ctx.createBuffer(1, 4096, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
  n.buffer = buf;
  // 两层带通：一层是墨锭刮砚台的沙沙，一层是低频的闷响
  const f1 = ctx.createBiquadFilter();
  f1.type = 'bandpass';
  f1.frequency.value = 360 + Math.random() * 300;
  f1.Q.value = 1.2;
  const f2 = ctx.createBiquadFilter();
  f2.type = 'bandpass';
  f2.frequency.value = 820 + Math.random() * 380;
  f2.Q.value = 2.2;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.02 + 0.045 * k, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14 + 0.08 * k);
  n.connect(f1); f1.connect(g);
  n.connect(f2); f2.connect(g);
  g.connect(master);
  n.start(t); n.stop(t + 0.26);
}

/** 军鼓：闷的一击，营里传令用。n = 敲几下 */
export function drum(n = 3) {
  if (!ensure()) return;
  for (let i = 0; i < n; i++) {
    const t = ctx.currentTime + i * 0.66;
    // 鼓皮：低频快速下滑
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(168, t);
    o.frequency.exponentialRampToValueAtTime(54, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.42, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.68);
    // 鼓边：短促的皮面噪声
    const b = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, 4096, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 3);
    b.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.2, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    b.connect(f); f.connect(ng); ng.connect(master);
    b.start(t);
  }
}

/** 风：棕噪声过带通，滤波器频率慢慢来回，像帐外的呼啸 */
let windNode = null, windGain = null;
export function wind(on) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  if (on) {
    if (windNode) return;
    const n = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 4), ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + (Math.random() * 2 - 1) * 0.024) / 1.022;
      d[i] = last * 3.4;
    }
    n.buffer = buf; n.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 480;
    f.Q.value = 0.75;
    // 缓慢摆动，风才有起伏
    const lfo = ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.value = 0.11;
    const lg = ctx.createGain(); lg.gain.value = 320;
    lfo.connect(lg); lg.connect(f.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.085, t + 2.6);
    n.connect(f); f.connect(g); g.connect(master);
    n.start(t); lfo.start(t);
    windNode = { n, lfo }; windGain = g;
  } else {
    if (!windNode) return;
    const { n, lfo } = windNode;
    windGain.gain.cancelScheduledValues(t);
    windGain.gain.setTargetAtTime(0.0001, t, 0.9);
    n.stop(t + 4); lfo.stop(t + 4);
    windNode = null; windGain = null;
  }
}

/** 低音持续声：环境 */
export function ambient(on) {
  if (!ensure()) return;
  if (on && !drone) {
    drone = ctx.createGain();
    drone.gain.value = 0;
    drone.connect(master);
    [55, 82.4, 110].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.value = i === 0 ? 0.05 : 0.012;
      o.connect(g); g.connect(drone); o.start();
    });
    drone.gain.setTargetAtTime(0.5, ctx.currentTime, 2.0);
  } else if (!on && drone) {
    drone.gain.setTargetAtTime(0, ctx.currentTime, 1.2);
  }
}

/** 灼：火贴龟甲，长按越久越响。on=true 起，false 停 */
let scorchNode = null, scorchGain = null;
export function scorch(on) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  if (on) {
    if (scorchNode) return;
    const n = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = buf;
    n.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1500;
    f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055, t + 1.15); // 随长按渐起
    // 一点低频，像火在吹
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 92;
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.03, t + 1.15);
    o.connect(og); og.connect(master); o.start(t);

    n.connect(f); f.connect(g); g.connect(master);
    n.start(t);
    scorchNode = { n, o };
    scorchGain = g;
  } else {
    if (!scorchNode) return;
    const { n, o } = scorchNode;
    scorchGain.gain.cancelScheduledValues(t);
    scorchGain.gain.setTargetAtTime(0.0001, t, 0.05);
    n.stop(t + 0.3);
    o.stop(t + 0.3);
    scorchNode = null;
    scorchGain = null;
  }
}

/** 裂：龟甲受热炸开，极短的高频爆 */
export function crack() {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const n = ctx.createBufferSource();
  const buf = ctx.createBuffer(1, 4096, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 5);
  }
  n.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 1100;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.26, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
  n.connect(f); f.connect(g); g.connect(master);
  n.start(t);
  n.stop(t + 0.3);
}

/** 火塘：柴烧着的底噪，加上不定时的"劈啪"爆裂
    一个 loopable 的棕噪声垫底，再随机撒干柴的爆点 */
let fireNode = null, fireGain = null, fireTimer = 0;
export function fire(on) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  if (on) {
    if (fireNode) return;
    const n = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 3), ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + (Math.random() * 2 - 1) * 0.03) / 1.03;
      d[i] = last * 2.2;
    }
    n.buffer = buf; n.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 430; lp.Q.value = 0.6;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 70;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 1.8);
    n.connect(lp); lp.connect(hp); hp.connect(g); g.connect(master);
    n.start(t);
    fireNode = n; fireGain = g;

    const loop = () => {
      if (!fireNode) return;
      firePop();
      fireTimer = setTimeout(loop, 240 + Math.random() * 1500);
    };
    fireTimer = setTimeout(loop, 420 + Math.random() * 900);
  } else {
    if (!fireNode) return;
    clearTimeout(fireTimer); fireTimer = 0;
    const n = fireNode; fireNode = null;
    fireGain.gain.cancelScheduledValues(t);
    fireGain.gain.setTargetAtTime(0.0001, t, 0.45);
    n.stop(t + 2);
    fireGain = null;
  }
}

/** 一根干柴爆开：极短、带随机音高的脆响 */
function firePop() {
  if (!ensure()) return;
  const t = ctx.currentTime + Math.random() * 0.05;
  const len = Math.floor(ctx.sampleRate * 0.07);
  const n = ctx.createBufferSource();
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 7);
  n.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1300 + Math.random() * 2600;
  f.Q.value = 1.7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.05 + Math.random() * 0.11, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06 + Math.random() * 0.09);
  n.connect(f); f.connect(g); g.connect(master);
  n.start(t);
}

/** 一声叹息：气从鼻子里出来，音高往下沉 */
export function sigh() {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 1.5);
  const n = ctx.createBufferSource();
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.Q.value = 3.2;
  f.frequency.setValueAtTime(640, t);
  f.frequency.linearRampToValueAtTime(270, t + 1.15);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.085, t + 0.22);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  n.connect(f); f.connect(g); g.connect(master);
  n.start(t); n.stop(t + 1.5);
}

/** 全体静音（兆裂那一刻用） */
export function silence() {
  if (!ctx || !master) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
}
export function unsilence() {
  if (!ctx || !master) return;
  master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.6);
}
