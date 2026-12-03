import * as A from '../audio.js';
import { ROLE } from '../data/roles.js';

/* 开口借钱
   不再用一个孤零零的按钮循环，改成正经的对话框：
   惊先吭哧半天，垣柏替他开了口。对话走完才开始数钱。 */

const LINES = [
  { who: '惊', x: '垣柏，我……' },
  { who: '垣柏', x: '（他没抬头，磨刀声一下一下地响着。）', act: true },
  { who: '惊', x: '那个……' },
  { who: '垣柏', x: '缺钱了吧？' },
  { who: '惊', x: '……', act: true },
  { who: '垣柏', x: '说个数。' },
  { who: '惊', x: '三百。' },
  { who: '垣柏', x: '（他解下钱袋递过来。）拿着。' },
];

const FACE = { '惊': 'jing', '垣柏': 'yuanbo' };

export default {
  id: 'borrow',
  hint: '点按继续',
  mount(root, api) {
    root.innerHTML = `
      <div class="mini g-borrow">
        <div class="bv-wrap" id="bvwrap">
          <div class="bv-lines" id="bvlines"></div>
          <div class="bv-coins" id="bvcoins"></div>
        </div>
        <div class="bv-bar">
          <span class="bv-hint" id="hint">点按继续</span>
          <span class="bv-dots" id="bvdots">${LINES.map(() => '<i></i>').join('')}</span>
        </div>
      </div>`;

    const lines = root.querySelector('#bvlines');
    const coins = root.querySelector('#bvcoins');
    const hint = root.querySelector('#hint');
    const dots = [...root.querySelectorAll('#bvdots i')];
    const wrap = root.querySelector('#bvwrap');

    let i = -1;
    let busy = false;
    let phase = 'talk';

    function faceHTML(who) {
      const f = FACE[who] || 'jing';
      return `<div class="dlg-face"><img src="assets/char/${f}-face.webp" alt="${who}"></div>`;
    }

    function say(n) {
      const b = LINES[n];
      const role = ROLE[b.who] || '';
      lines.innerHTML = `<div class="dlg${b.who === '垣柏' ? ' other' : ''}${b.act ? ' act' : ''}">
        ${faceHTML(b.who)}
        <div class="dlg-body">
          <span class="dlg-name">${b.who}${role ? '<i>' + role + '</i>' : ''}</span>
          <p class="dlg-txt">${b.x}</p>
        </div>
      </div>`;
      dots.forEach((d, k) => d.classList.toggle('on', k <= n));
      if (b.who === '垣柏') A.tick(300, 0.03, 0.12);
    }

    function next() {
      if (busy) return;
      if (phase === 'talk') {
        i++;
        if (i < LINES.length) { say(i); return; }
        phase = 'count';
        hint.innerHTML = '钱到手了。<b>点三下，数好三百钱。</b>';
        lines.innerHTML = '';
        dots.forEach(d => d.classList.add('off'));
        countCoins();
        return;
      }
    }

    wrap.addEventListener('click', next);
    next();                       // 一进来就摆出第一句，别留一张空画面

    function countCoins() {
      coins.innerHTML = '';
      let picked = 0;
      for (let k = 0; k < 6; k++) {
        const c = document.createElement('div');
        c.className = 'coin';
        c.addEventListener('click', e => {
          e.stopPropagation();
          if (c.classList.contains('picked') || phase !== 'count') return;
          c.classList.add('picked');
          picked++;
          A.tick(660 + picked * 40, 0.045, 0.14);
          if (picked === 3) {
            phase = 'done';
            hint.innerHTML = '<b>三百，先把眼前的急事应付过去。</b>';
            setTimeout(api.done, 1300);
          }
        });
        coins.appendChild(c);
      }
    }
  },
};
