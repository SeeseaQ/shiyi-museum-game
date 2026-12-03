import { scenes } from './data/scenes.js';
import { ROLE } from './data/roles.js';
import { knowledge } from './data/knowledge.js';
import { games } from './games/index.js';
import * as S from './state.js';
import * as A from './audio.js';
import * as C from './cloud.js';

const app = document.getElementById('app');
const veil = document.getElementById('veil');

// 出错时把信息写进 title，便于自动化检查
window.addEventListener('error', e => { document.title = 'ERR: ' + e.message; });
window.addEventListener('unhandledrejection', e => { document.title = 'ERR: ' + (e.reason?.message || e.reason); });

let st = S.load() || S.fresh();
let scene = null;
let phase = 'cover';   // cover | beats | mini | after | card | end
let idx = 0;
let busy = false;
let sfxDone = '';

/* 人物：设定图里抠出来的头像，按场景 who 取 */
const CHAR = { '07号': 'admin', '07号管理员': 'admin', '惊': 'jing', '黑夫': 'heifu', '衷': 'zhong', '母亲': 'mother', '垣柏': 'yuanbo' };
const faceOf = who => `assets/char/${CHAR[who] || 'admin'}-face.webp`;

/* 幕 → 文物出处：原文卡最下面那行小字，逐条可用 beat.src 覆盖 */
const RELIC = {
  1: '曾侯乙编钟 · 湖北省博物馆',
  2: '睡虎地 4 号秦墓 · 墨与石砚 · 湖北省博物馆',
  3: '黑夫木牍 · 湖北省博物馆',
  4: '秦半两 · 云梦出土',
  6: '黑夫木牍 · 湖北省博物馆',
  7: '睡虎地秦简 · 日书 · 湖北省博物馆',
  8: '黑夫木牍 · 湖北省博物馆',
  9: '黑夫木牍 · 湖北省博物馆',
};

/* 顶栏图标：细线，1.4 描边 */
const ICON = {
  back: '<svg viewBox="0 0 24 24"><path d="M19 12H5.5"/><path d="M11 5.5 4.5 12l6.5 6.5"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M4 11.2 12 4.4l8 6.8"/><path d="M6.7 9.9v9.5h10.6V9.9"/><path d="M10.5 19.4v-4h3v4"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4z"/><path d="M16 9.8l4.4 4.4M20.4 9.8 16 14.2"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2 2 0 0 1 6 3.5h13v17H6a2 2 0 0 1-2-2z"/><path d="M8 3.5v17"/><path d="M11 8h5M11 12h5"/></svg>',
  snd: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};

/* ───────── 封面 ───────── */
function cover() {
  phase = 'cover';
  document.body.dataset.tone = 'real';
  document.body.dataset.phase = 'cover';
  const has = st.scene > 1 || st.done.length > 0;
  app.innerHTML = `
    <div class="cover">
      <img class="cover-bg" src="assets/scenes/s01.webp" alt="曾侯乙编钟　湖北省博物馆">
      <div class="cover-shade"></div>
      <div class="cover-in">
        <h1>拾遗</h1>
        <div class="sub">叙 事 互 动 · 历 史 解 谜</div>
        <p class="poem">一封家书，留在夜深人静的博物馆。</p>
        <button class="start" id="go">${has ? '继 续' : '开 始'}</button>
        ${has ? '<button class="resume" id="restart">重新开始</button>' : ''}
      </div>
      <div class="cover-cap">曾侯乙编钟　六十五件<br>湖北省博物馆　实景</div>
      <div class="hint">建议佩戴耳机 · 全程约 12 分钟</div>
    </div>`;
  document.getElementById('go').onclick = () => {
    A.unlock(); A.ambient(true);
    if (!has) { st = S.fresh(); S.save(st); enter(1); }
    else enter(st.scene);
  };
  const rs = document.getElementById('restart');
  if (rs) rs.onclick = () => { st = S.fresh(); S.save(st); A.unlock(); A.ambient(true); enter(1); };
}

/* ───────── 进入某一幕 ───────── */
function enter(id) {
  A.wind(false);
  A.fire(false);
  scene = scenes.find(s => s.id === id);
  if (!scene) return ending();
  st.scene = id; S.save(st);
  document.body.dataset.tone = scene.tone || 'real';
  phase = 'beats';
  idx = 0;
  sfxDone = '';
  draw();
}

/* ───────── 返回上一步 ───────── */
/* 先退一句台词；退到本幕开头，再回到上一幕的末尾 */
function back() {
  if (phase === 'cover' || phase === 'end' || !scene || busy) return;
  A.wind(false);
  A.fire(false);

  if (phase === 'beats' && idx > 0) { idx--; draw(); return; }
  if (phase === 'after' && idx > 0) { idx--; draw(); return; }

  // 从小游戏 / 知识卡退回来，落回本幕最后一句
  if (phase === 'mini' || phase === 'card') {
    if (phase === 'card' && scene.after?.length) { phase = 'after'; idx = scene.after.length - 1; }
    else { phase = 'beats'; idx = scene.beats.length - 1; }
    draw();
    return;
  }

  // 已在幕首：回到上一幕末尾
  const prev = scenes.find(x => x.id === scene.id - 1);
  if (prev) {
    enter(prev.id);
    if (prev.after?.length) { phase = 'after'; idx = prev.after.length - 1; }
    else { phase = 'beats'; idx = prev.beats.length - 1; }
    draw();
    return;
  }
  A.ambient(false);
  cover();
}

/* ───────── 剧情音效：一条台词只响一次 ───────── */
function fireSfx() {
  if (phase !== 'beats' && phase !== 'after') return;
  const list = phase === 'beats' ? scene.beats : (scene.after || []);
  const b = list[idx];
  if (!b || !b.sfx) return;
  const key = scene.id + ':' + phase + ':' + idx;
  if (key === sfxDone) return;
  sfxDone = key;
  if (b.sfx === 'drum') A.drum(3);
  else if (b.sfx === 'wind') A.wind(true);
  else if (b.sfx === 'still') A.wind(false);
  else if (b.sfx === 'fire') A.fire(true);
  else if (b.sfx === 'fireoff') A.fire(false);
}

/* ───────── 渲染 ───────── */
function draw() {
  const s = scene;
  document.body.dataset.phase = phase;
  // 小游戏和知识卡阶段不吹风
  if (phase === 'mini' || phase === 'card') A.wind(false);
  const beats = phase === 'beats' ? s.beats : (phase === 'after' ? (s.after || []) : []);
  // 一次只留一条：对话框只有一个，场景描述也只有一个
  const shown = beats.slice(idx, idx + 1);
  const body = phase === 'beats' || phase === 'after'
    ? `<div class="stage-in">
         ${idx === 0 ? `<h2 class="scene-title">${s.stamp ? `<span class="stamp">${s.stamp}</span>` : ''}${s.title}</h2>` : ''}
         <div class="lines" id="lines">${shown.map(b => `<div class="ln">${lineHTML(b)}</div>`).join('')}</div>
       </div>`
    : phase === 'mini' ? '<div id="miniroot"></div>'
    : phase === 'card' ? cardHTML() : '';

  app.innerHTML = `
    <div class="scene-bg" id="scenebg"><img src="assets/scenes/${s.bg || 's01'}.webp" alt=""></div>

    <header class="hud">
      <div class="hud-l">
        <button class="hh wide" id="h-back" data-tip="返回上一步" aria-label="返回上一步">${ICON.back}<em>上一步</em></button>
        <i class="hud-sep"></i>
      </div>

      <ol class="steps" id="steps">${scenes.map(x =>
        `<li class="${x.id < s.id ? 'done' : x.id === s.id ? 'now' : 'future'}" title="第 ${x.id} 幕　${x.title}"><span></span></li>`).join('')}</ol>

      <div class="hud-r">
        <i class="hud-sep"></i>
        <button class="hh" id="h-codex" data-tip="图鉴" aria-label="图鉴">${ICON.book}</button>
        <button class="hh${A.isMuted() ? ' off' : ''}" id="h-snd" data-tip="${A.isMuted() ? '打开声音' : '静音'}" aria-label="声音">${A.isMuted() ? ICON.mute : ICON.snd}</button>
        <button class="hh" id="h-menu" data-tip="菜单" aria-label="菜单">${ICON.menu}</button>
      </div>
    </header>

    <main class="stage${phase === 'mini' ? ' mini' : ''}${phase === 'card' ? ' wide' : ''}${phase === 'beats' || phase === 'after' ? ' text' : ''}" id="stage">${body}</main>

    <footer class="bottom">
      <span class="hint-inline" id="hintline"></span>
      <button class="next" id="next"><span class="lbl">${nextLabel()}</span><span class="arrow">→</span></button>
    </footer>`;

  document.getElementById('next').onclick = advance;
  document.getElementById('h-back').onclick = back;
  document.getElementById('h-codex').onclick = () => openCodex();
  document.getElementById('h-menu').onclick = () => openMenu();
  document.getElementById('h-snd').onclick = e => {
    A.unlock();
    const on = !A.isMuted();
    A.mute(on);
    const btn = e.currentTarget;
    btn.innerHTML = on ? ICON.mute : ICON.snd;
    btn.dataset.tip = on ? '打开声音' : '静音';
    btn.classList.toggle('off', on);
  };

  // 键盘提示：桌面答辩时告诉评审「空格也能推」
  const hl = document.getElementById('hintline');
  if (hl && matchMedia('(hover:hover) and (min-width:900px)').matches
      && (phase === 'beats' || phase === 'after' || phase === 'card')) hl.textContent = '按 空格 继续';

  if (phase === 'mini') startMini();
  if (phase === 'card') mountCard();
  if (phase === 'beats' || phase === 'after') {
    const st_ = document.getElementById('stage');
    if (st_) st_.scrollTop = st_.scrollHeight;
    fireSfx();
  }
}

// 原文里把被注释的词划出来（长词优先，避免“恙”嵌进“毋恙”）
function markOrigin(text, g) {
  if (!g || !g.length) return text;
  const words = [...new Set(g.map(x => x[0]))].sort((a, b) => b.length - a.length);
  const store = [];
  let s = text;
  words.forEach(w => {
    const i = store.length;
    store.push(w);
    s = s.split(w).join('\u0001' + i + '\u0002');
  });
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => `<em>${store[+i]}</em>`);
}

// 词注：像小学课本那样，原文下面一行小字解释
function glossHTML(g) {
  if (!g || !g.length) return '';
  return `<div class="gloss">${g.map(([w, m]) => `<span><i>${w}</i>${m}</span>`).join('')}</div>`;
}

function lineHTML(b) {
  // 心里话：不当台词念，压在画面下方，斜体 + 一道细线
  if (b.t === 'i') return `<div class="inner"><span class="inner-tag">心里</span><p>${b.x}</p></div>`;
  // 有原文 / 有出处的：出一张单栏卡，底下缀文物名
  if (b.o || b.t === 'o') return noteHTML(b);
  // 旁白：白字直接浮在画面上
  if (b.t === 'n') return `<p class="narr">${b.x}</p>`;
  // 对话：无框头像 + 名字 + 台词
  return dlgHTML(b);
}

function dlgHTML(b) {
  const who = b.by || scene.who || '07号';
  const role = ROLE[who] || '';
  return `<div class="dlg${b.t === 'h' ? ' hit' : ''}">
    <div class="dlg-face"><img src="${faceOf(who)}" alt="${who}"></div>
    <div class="dlg-body">
      <span class="dlg-name">${who}${role ? '<i>' + role + '</i>' : ''}</span>
      <p class="dlg-txt">${b.x}</p>
    </div>
  </div>`;
}

/* 原文卡：只要一栏，顺序按“先看懂，再看原话”排——
   白话在上一行、字大；原文缩到下一行、字小；再是词注；最后缀出处。 */
function noteHTML(b) {
  const orig = b.o || b.x || '';
  const plain = (b.x && b.x !== orig) ? b.x : '';
  const isOrig = !b.ol || b.ol === '原文';
  const src = b.src || RELIC[scene.id] || '';
  if (isOrig) {
    return `<div class="note">
      <span class="note-tag">${b.ol || '原文'}</span>
      ${plain ? `<p class="note-plain lead">${plain}</p>` : ''}
      ${plain ? `<span class="note-orig-label">原文</span>` : ''}
      <p class="note-orig">${markOrigin(orig, b.g)}</p>
      ${glossHTML(b.g)}
      ${src ? `<p class="note-src">${src}</p>` : ''}
    </div>`;
  }
  return `<div class="note">
    <span class="note-tag">${b.ol}</span>
    <p class="note-main">${markOrigin(b.x || orig, b.g)}</p>
    ${plain && plain !== (b.x || orig) ? `<p class="note-plain">${plain}</p>` : ''}
    ${glossHTML(b.g)}
    ${src ? `<p class="note-src">${src}</p>` : ''}
  </div>`;
}

function kcardHTML(k) {
  const shots = k.shots || [];
  const many = shots.length > 1;
  return `
    <div class="kcard">
      <div class="khead"><span class="ktag">知识卡</span><b>${k.title}</b></div>
      ${shots.length ? `
      <div class="kshots">
        <div class="ktrack">
          ${shots.map((s, i) => `<figure class="kshot"><img src="${s.src}" alt="${s.cap || k.title}" data-cap="${s.cap || ''}" loading="lazy"></figure>`).join('')}
        </div>
        ${many ? `<div class="kdots">${shots.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}
        ${many ? `<span class="knum">1 / ${shots.length}</span>` : ''}
      </div>
      <div class="kcap">${shots[0]?.cap || ''}</div>
      ${many ? '<div class="kswipe">左右滑动切换，点击图片放大</div>' : '<div class="kswipe">点击图片放大</div>'}
      ` : ''}
      <div class="kbody"><p>${k.body}</p></div>
    </div>`;
}

function cardHTML() {
  const k = knowledge[scene.card];
  if (!k) return '';
  return kcardHTML(k) + '<p class="mini-hint" style="margin-top:14px">这张卡已收进图鉴。</p>';
}

/* ───────── 图鉴 / 菜单 ───────── */
function cardSceneMap() {
  const m = {};
  scenes.forEach(s => { if (s.card) m[s.card] = s.id; });
  return m;
}

const CX = { ids: [], cur: 0, sheet: null, grid: null, detail: null };

function openCodex() {
  if (document.querySelector('.sheet')) return;
  const map = cardSceneMap();
  const all = Object.keys(knowledge);
  const open = all.filter(id => {
    const sid = map[id];
    return (sid != null && st.done.includes(sid)) || st.done.length >= 9;
  });
  CX.ids = open;

  const rows = all.map(id => {
    const k = knowledge[id];
    const unlocked = open.includes(id);
    const thumb = k.shots?.[0]?.src || '';
    return `<div class="cx${unlocked ? '' : ' lock'}"${unlocked ? ` data-cid="${id}" tabindex="0"` : ''}>
      <img src="${thumb}" alt="">
      <div><b>${unlocked ? k.title : '未收集'}</b>
      <span>${unlocked ? k.body : '翻开卡片。'}</span></div>
    </div>`;
  }).join('');

  const d = document.createElement('div');
  d.className = 'sheet';
  d.innerHTML = `
    <div class="sheet-hd"><b>图鉴</b><span id="cx-n">${open.length} / ${all.length} 张卡</span>
      <button id="cx-close">关闭</button></div>
    <div class="codex" id="cx-grid">${rows}</div>
    <div class="cx-detail" id="cx-detail" hidden></div>`;
  document.body.appendChild(d);
  CX.sheet = d;
  CX.grid = d.querySelector('#cx-grid');
  CX.detail = d.querySelector('#cx-detail');

  d.querySelector('#cx-close').onclick = () => closeCodex();
  d.addEventListener('click', e => { if (e.target === d) closeCodex(); });

  // 点卡片打开
  CX.grid.addEventListener('click', e => {
    const el = e.target.closest('.cx[data-cid]');
    if (el) showCard(el.dataset.cid);
  });
  CX.grid.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest('.cx[data-cid]');
    if (el) { e.preventDefault(); showCard(el.dataset.cid); }
  });

  // 详情里的返回 / 翻页
  CX.detail.addEventListener('click', e => {
    if (e.target.closest('.cxd-back')) return toGrid();
    if (e.target.closest('.cxd-nav.prev')) return stepCard(-1);
    if (e.target.closest('.cxd-nav.next')) return stepCard(1);
  });
}

function closeCodex() {
  CX.sheet?.remove();
  CX.sheet = CX.grid = CX.detail = null;
  CX.ids = [];
}

function showCard(cid) {
  if (!CX.detail) return;
  CX.cur = Math.max(0, CX.ids.indexOf(cid));
  renderDetail();
}

function stepCard(delta) {
  const n = CX.cur + delta;
  if (n < 0 || n >= CX.ids.length) return;
  CX.cur = n;
  renderDetail();
}

function renderDetail() {
  const cid = CX.ids[CX.cur];
  const k = knowledge[cid];
  if (!k) return;
  CX.grid.hidden = true;
  CX.detail.hidden = false;
  CX.sheet.dataset.detail = '1';
  CX.detail.innerHTML = `
    <div class="cxd-bar">
      <button class="cxd-back">←　图 鉴</button>
      <span class="cxd-idx">${CX.cur + 1} / ${CX.ids.length}</span>
      <span class="cxd-hint">按左右键切换；手机上左右滑动</span>
    </div>
    <div class="cxd-stage">
      <button class="cxd-nav prev" ${CX.cur === 0 ? 'disabled' : ''} aria-label="上一张">‹</button>
      ${kcardHTML(k)}
      <button class="cxd-nav next" ${CX.cur === CX.ids.length - 1 ? 'disabled' : ''} aria-label="下一张">›</button>
    </div>`;
  mountShots(CX.detail);
  bindCardSwipe(CX.detail);
}

function toGrid() {
  CX.grid.hidden = false;
  CX.detail.hidden = true;
  CX.detail.innerHTML = '';
  CX.sheet.dataset.detail = '0';
}

// 在详情上左右滑切卡（避开图片区域，避免和图片横滑打架）
function bindCardSwipe(root) {
  if (CX.ids.length < 2) return;
  let x0 = null, y0 = 0, onImg = false;
  root.addEventListener('pointerdown', e => {
    onImg = !!e.target.closest('.kshots');
    if (onImg) return;
    x0 = e.clientX; y0 = e.clientY;
  });
  root.addEventListener('pointerup', e => {
    if (x0 == null || onImg) { x0 = null; return; }
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    stepCard(dx < 0 ? 1 : -1);
  });
}

function openMenu() {
  if (document.querySelector('.sheet')) return;
  const d = document.createElement('div');
  d.className = 'sheet';
  d.innerHTML = `
    <div class="sheet-hd"><b>菜单</b><span>拾遗</span>
      <button id="m-close">关闭</button></div>
    <div class="menu-list">
      <button id="m-snd">声音：${A.isMuted() ? '已关闭' : '开启'}<i>没有背景音乐，只有现场音效。</i></button>
      <button id="m-home">回到封面<i>进度会保留，回来点继续</i></button>
      <button id="m-reset">重新开始<i>会清空游戏进度和已收集的卡片</i></button>
    </div>`;
  document.body.appendChild(d);
  const close = () => d.remove();
  d.querySelector('#m-close').onclick = close;
  d.querySelector('#m-snd').onclick = () => {
    A.unlock(); A.mute(!A.isMuted());
    d.querySelector('#m-snd').innerHTML = `声音：${A.isMuted() ? '已关闭' : '开启'}<i>没有背景音乐，只有现场音效。</i>`;
  };
  d.querySelector('#m-home').onclick = () => { close(); A.ambient(false); cover(); };
  // 重玩要二次确认，别一点就清档
  d.querySelector('#m-reset').onclick = () => {
    const b = d.querySelector('#m-reset');
    if (b.dataset.armed !== '1') {
      b.dataset.armed = '1';
      b.innerHTML = '确定清空？<i>再点一次，进度和卡片都会清空，无法恢复。</i>';
      b.style.borderColor = 'rgba(201,111,90,.7)';
      setTimeout(() => {
        if (!b.isConnected || b.dataset.armed !== '1') return;
        b.dataset.armed = '0';
        b.style.borderColor = '';
        b.innerHTML = '重新开始<i>会清空游戏进度和已收集的卡片</i>';
      }, 4000);
      return;
    }
    close(); st = S.fresh(); S.save(st); cover();
  };
}

/* ───────── 知识卡：横滑 + 放大 ───────── */
function mountCard() {
  mountShots(document.getElementById('stage'));
}

function mountShots(root) {
  if (!root) return;
  const wrap = root.querySelector('.kshots');
  if (!wrap) return;
  const track = root.querySelector('.ktrack');
  const shots = [...track.children];
  const dots = [...root.querySelectorAll('.kdots i')];
  const num = root.querySelector('.knum');
  const cap = root.querySelector('.kcap');
  let i = 0, x0 = 0, dx = 0, drag = false, w = 0, moved = false;

  const go = (n, anim = true) => {
    i = Math.max(0, Math.min(shots.length - 1, n));
    track.classList.toggle('anim', anim);
    track.style.transform = `translate3d(${-i * 100}%,0,0)`;
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    if (num) num.textContent = (i + 1) + ' / ' + shots.length;
    if (cap) cap.textContent = (shots[i].querySelector('img') || {}).dataset?.cap || '';
  };

  if (shots.length > 1) {
    wrap.addEventListener('pointerdown', e => {
      drag = true; moved = false; x0 = e.clientX; dx = 0; w = wrap.clientWidth;
      track.classList.remove('anim');
      try { wrap.setPointerCapture(e.pointerId); } catch (_) {}
    });
    wrap.addEventListener('pointermove', e => {
      if (!drag) return;
      dx = e.clientX - x0;
      if (Math.abs(dx) > 6) moved = true;
      track.style.transform = `translate3d(calc(${-i * 100}% + ${dx}px),0,0)`;
    });
    const end = () => {
      if (!drag) return;
      drag = false;
      const th = Math.min(64, w * 0.16);
      if (dx < -th) go(i + 1); else if (dx > th) go(i - 1); else go(i);
    };
    wrap.addEventListener('pointerup', end);
    wrap.addEventListener('pointercancel', end);
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
  }

  // 点图放大
  wrap.addEventListener('click', () => {
    if (moved) return;
    const img = shots[i] && shots[i].querySelector('img');
    if (!img) return;
    viewShot(img.src, img.dataset.cap || '');
  });
}

function viewShot(src, txt) {
  const d = document.createElement('div');
  d.className = 'kview';
  d.innerHTML = `<span class="x">×</span><div class="kview-in"><img src="${src}" alt=""></div>
    <span class="ktip">点击图片放大</span>
    <figcaption>${txt}</figcaption>`;
  const tip = d.querySelector('.ktip');
  d.querySelector('.x').addEventListener('click', e => { e.stopPropagation(); d.remove(); });
  d.querySelector('.kview-in').addEventListener('click', () => {
    const on = d.classList.toggle('zoom');
    tip.textContent = on ? '拖动查看细节，再点一次还原' : '点击图片放大';
    if (on) { d.scrollLeft = 0; d.scrollTop = 0; }
  });
  document.body.appendChild(d);
}

function nextLabel() {
  if (phase === 'card') return '收下';
  if (phase === 'mini') return '';
  const list = phase === 'beats' ? scene.beats : (scene.after || []);
  if (idx < list.length - 1) return '继续';
  if (phase === 'beats' && scene.mini) return '动手';
  if (phase === 'beats' && !scene.after?.length && !scene.card) return '下一幕';
  if (phase === 'after') return scene.card ? '记一笔' : '下一幕';
  return '继续';
}

/* ───────── 推进 ───────── */
// 上一条台词：克隆到浮层里往上淡出再删。整块重绘的话新旧会硬切，
// 说话像翻页；这么做才像话一句一句闪过去。
function ghostLine() {
  const cur = document.querySelector('#lines > .ln');
  if (!cur) return;
  document.querySelectorAll('.ln-ghost').forEach(g => g.remove());
  const r = cur.getBoundingClientRect();
  const g = document.createElement('div');
  g.className = 'ln-ghost';
  g.style.left = r.left + 'px';
  g.style.top = r.top + 'px';
  g.style.width = r.width + 'px';
  g.innerHTML = cur.innerHTML;
  document.body.appendChild(g);
  requestAnimationFrame(() => g.classList.add('out'));
  setTimeout(() => g.remove(), 720);
}

function advance() {
  if (busy) return;
  if (phase === 'beats') {
    if (idx < scene.beats.length - 1) { ghostLine(); idx++; draw(); return; }
    // beats 结束
    if (scene.mini) { phase = 'mini'; draw(); return; }
    if (scene.after?.length) { phase = 'after'; idx = 0; draw(); return; }
    if (scene.card) { phase = 'card'; draw(); return; }
    return finishScene();
  }
  if (phase === 'after') {
    if (idx < (scene.after.length - 1)) { ghostLine(); idx++; draw(); return; }
    if (scene.card) { phase = 'card'; draw(); return; }
    return finishScene();
  }
  if (phase === 'card') return finishScene();
}

/* ───────── 小游戏 ───────── */
function startMini() {
  const g = games[scene.mini];
  if (!g) { phase = 'after'; idx = 0; draw(); return; }
  busy = false;
  const root = document.getElementById('miniroot');
  const nextBtn = document.getElementById('next');
  if (nextBtn) nextBtn.style.visibility = 'hidden';

  let finished = false;
  const finish = () => {
    if (finished || phase !== 'mini') return;
    finished = true;
    if (nextBtn) nextBtn.style.visibility = 'visible';
    setTimeout(() => {
      if (scene.after?.length) { phase = 'after'; idx = 0; }
      else if (scene.card) { phase = 'card'; }
      else return finishScene();
      draw();
    }, 240);
  };

  g.mount(root, { done: finish });

  // 流程自测：?fast=1 时小游戏自动完成
  if (new URLSearchParams(location.search).get('fast')) setTimeout(finish, 400);
}

/* ───────── 换幕 ───────── */
function finishScene() {
  if (!st.done.includes(scene.id)) st.done.push(scene.id);
  S.save(st);
  const next = scenes.find(s => s.id === scene.id + 1);
  if (!next) return ending();

  veil.classList.add('on', 'show');
  setTimeout(() => {
    veil.classList.remove('show');
    enter(next.id);
    requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.remove('on')));
  }, 800);
}

/* ───────── 结局 ───────── */
function ending() {
  phase = 'end';
  document.body.dataset.phase = 'end';
  A.ambient(false);
  A.wind(false);
  A.fire(false);
  document.body.dataset.tone = 'real';
  app.innerHTML = `
    <div class="cover end">
      <img class="cover-bg" src="assets/scenes/s09.webp" alt="">
      <div class="cover-shade"></div>
      <div class="dm-layer" id="dm" aria-hidden="true"></div>

      <div class="end-text">
        <div class="end-eyebrow">两千多年后</div>
        <h2 class="end-title">留一行字吧。</h2>
        <div class="end-body">
          <p>公元前 223 年，黑夫和惊在战场上给大哥写信。</p>
          <p>他们不知道这封信能不能寄到，也不知道自己能不能活到明天。</p>
          <p>五百二十七个字，是乱世里最平凡的牵挂。</p>
          <p>收信的衷没有留下更多记录。</p>
          <p>今天，我们隔着玻璃读到木牍上的字。</p>
          <p>木牍上没有战功的记述，只有一句问候：娘安好么？</p>
          <p class="fin">两千多年过去，这封信还在。</p>
        </div>
      </div>

      <div class="wall">
        <div class="wall-hd">
          <b>回音</b>
          <span class="wall-n" id="walln"></span>
        </div>
        <div class="wall-in">
          <textarea id="note" maxlength="40" rows="2"
            placeholder="想留句话给他们吗？写在这里吧。"></textarea>
          <button id="leave" disabled>留下</button>
        </div>
        <div class="wall-msg" id="wmsg"></div>
      </div>

      <button class="start again" id="again">重新开始</button>
    </div>`;

  document.getElementById('again').onclick = () => {
    st = S.fresh(); S.save(st); A.ambient(true); enter(1);
  };

  mountWall();
}

/* ───────── 留言墙（云服务） ───────── */
function mountWall() {
  const ta = document.getElementById('note');
  const btn = document.getElementById('leave');
  const msg = document.getElementById('wmsg');
  const num = document.getElementById('walln');
  if (!ta || !btn) return;

  const say = (t, cls = '') => { msg.textContent = t; msg.className = 'wall-msg ' + cls; };

  // 输入框随内容长高，最多三行
  ta.addEventListener('input', () => {
    ta.style.height = 'auto';
    ta.style.height = Math.min(Math.max(ta.scrollHeight, 46), 92) + 'px';
    btn.disabled = !ta.value.trim();
    if (msg.textContent) say('');
  });

  async function refresh() {
    num.textContent = '';
    try {
      const [n, rows] = await Promise.all([C.totalNotes(), C.recentNotes(24)]);
      if (n > 0) num.textContent = `已有 ${n} 个人留过`;
      spawnDanmaku(rows);
    } catch (e) {
      say(C.explain(e) + '　', 'warn');
      const retry = document.createElement('button');
      retry.className = 'wall-retry';
      retry.textContent = '重试';
      retry.onclick = () => { say(''); refresh(); };
      msg.appendChild(retry);
      spawnDanmaku([{ body: '回音暂时没有送到' }]);
    }
  }

  btn.onclick = async () => {
    const text = ta.value.trim();
    if (!text) return;
    btn.disabled = true;
    btn.textContent = '…';
    try {
      const minutes = st.t0 ? (Date.now() - st.t0) / 60000 : null;
      await C.leaveNote(text, { stage: 9, minutes });
      ta.value = '';
      ta.style.height = '46px';
      say('记下了。玻璃上又多了一行字。', 'ok');
      await refresh();
    } catch (e) {
      say(C.explain(e), 'warn');
    } finally {
      btn.textContent = '留下';
      btn.disabled = !ta.value.trim();
    }
  };

  // 进场就拉一次，失败也不挡路
  refresh();
}

/* 留言以弹幕形式飘过：取最近若干条，随机高度/速度/字号铺满一层 */
function spawnDanmaku(rows) {
  const layer = document.getElementById('dm');
  if (!layer) return;
  const texts = (rows || [])
    .map(r => String((r && r.body) || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  layer.innerHTML = '';
  if (!texts.length) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const N = Math.min(18, Math.max(9, texts.length * 2));
  for (let i = 0; i < N; i++) {
    const el = document.createElement('span');
    el.className = 'dm';
    el.textContent = '\u201c' + texts[i % texts.length] + '\u201d';
    const dur = 30 + Math.random() * 26;
    el.style.top = (6 + Math.random() * 62).toFixed(2) + '%';
    el.style.animationDuration = dur.toFixed(1) + 's';
    el.style.animationDelay = (-Math.random() * dur).toFixed(1) + 's';
    el.style.fontSize = (15.5 + Math.random() * 6).toFixed(1) + 'px';
    el.style.opacity = (0.46 + Math.random() * 0.30).toFixed(2);
    layer.appendChild(el);
  }
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/* ───────── 键盘 ───────── */
document.addEventListener('keydown', e => {
  // 图鉴详情：左右切换，Esc 先回格子
  const sheet = document.querySelector('.sheet');
  if (sheet && sheet.dataset.detail === '1') {
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepCard(-1); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepCard(1); return; }
    if (e.key === 'Escape') { e.preventDefault(); toGrid(); return; }
  }
  if (e.key === ' ' || e.key === 'Enter') {
    if (phase === 'beats' || phase === 'after' || phase === 'card') {
      e.preventDefault();
      advance();
    }
  }
  if (e.key === 'Escape') document.querySelector('.sheet')?.remove();
});

/* ───────── 启动 ───────── */
cover();

// 调试直达：?s=3 进第 3 幕；?s=2&p=mini 直接看该幕小游戏
try {
  const q = new URLSearchParams(location.search);
  const js = Number(q.get('s'));
  if (q.get('end')) {
    st = S.fresh(); S.save(st);
    veil.classList.remove('on');
    ending();
  }
  if (js && scenes.some(s => s.id === js)) {
    st = S.fresh(); S.save(st);
    veil.classList.remove('on');
    enter(js);
    if (q.get('p') === 'mini' && scenes.find(s => s.id === js)?.mini) {
      phase = 'mini'; draw();
    }
    const auto = Number(q.get('auto'));
    if (auto > 0) {
      let n = 0;
      const step = () => {
        if (n++ >= auto) return;
        if (phase === 'beats' || phase === 'after' || phase === 'card') advance();
        setTimeout(step, 90);
      };
      setTimeout(step, 200);
    }
  }
} catch {}
