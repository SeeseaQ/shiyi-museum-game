import * as A from '../audio.js';

/* 灼龟看兆（改版）
   一整块龟甲，长按不放：手机震动、灼烧作响，
   龟甲从凿孔处横着裂开，裂纹透出红光。
   只裂一次。母亲没有再喊"不算"，只剩一声叹息。 */

const HOLD = 1300;   // 需要按住多久（毫秒）

export default {
  id: 'oracle',
  hint: '长按龟甲，别松手',
  mount(root, api) {
    root.innerHTML = `
      <div class="mini g-shell">
        <div class="shell-wrap">
          <div class="shell-fig" id="fig">
            <img class="shell-img whole" src="assets/cards/shell-whole.webp" alt="龟腹甲">
            <img class="shell-img cracked" src="assets/cards/shell-cracked.webp" alt="裂开的龟腹甲，裂纹发红光">
            <div class="shell-heat" id="heat"></div>
          </div>
        </div>
        <div class="shell-prog"><i id="prog"></i></div>
        <div class="shell-read">
          <div class="verdict" id="verdict"></div>
          <div class="shell-note" id="onote"></div>
        </div>
        <div class="shell-say" id="say"></div>
        <p class="mini-hint" id="hint">长按龟甲，别松手</p>
      </div>`;

    const fig = root.querySelector('#fig');
    const prog = root.querySelector('#prog');
    const heat = root.querySelector('#heat');
    const verdictEl = root.querySelector('#verdict');
    const noteEl = root.querySelector('#onote');
    const sayEl = root.querySelector('#say');
    const hint = root.querySelector('#hint');
    const wrap = root.querySelector('.g-shell');

    let holding = false;
    let done = false;
    let raf = 0;
    let start = 0;

    const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* iOS 不支持，静默 */ } };

    function tickProg(now) {
      const t = Math.min(1, (now - start) / HOLD);
      prog.style.width = (t * 100).toFixed(1) + '%';
      heat.style.opacity = t * 0.55;
      if (t >= 1) { ignite(); return; }
      if (holding) raf = requestAnimationFrame(tickProg);
    }

    function down(e) {
      if (done || holding) return;
      e.preventDefault();
      holding = true;
      start = performance.now();
      A.unlock();
      A.scorch(true);
      vib(25);
      hint.textContent = '别松手……';
      fig.classList.add('pressing');
      raf = requestAnimationFrame(tickProg);
    }

    function release() {
      if (!holding || done) return;
      holding = false;
      cancelAnimationFrame(raf);
      A.scorch(false);
      prog.style.width = '0%';
      heat.style.opacity = 0;
      fig.classList.remove('pressing');
      hint.textContent = '长按龟甲，别松手';
    }

    function ignite() {
      if (done) return;
      done = true;
      holding = false;
      cancelAnimationFrame(raf);
      A.scorch(false);
      fig.classList.remove('pressing');
      hint.textContent = '';
      prog.style.width = '100%';

      // 裂开：震动 + 裂声 + 红光浮出
      vib([70, 40, 150]);
      A.crack();
      fig.classList.add('burst');
      wrap.classList.add('is-cracked');

      setTimeout(() => {
        verdictEl.textContent = '不吉';
        verdictEl.classList.add('in');
        noteEl.textContent = '裂纹斜了，没压住预先画下的墨线。';
        noteEl.classList.add('in');
      }, 620);

      // 母亲：不再喊"不算"，只剩一声叹息
      setTimeout(() => {
        A.sigh();
        sayEl.className = 'shell-say sigh in';
        sayEl.innerHTML = '<em>娘叹了口气。</em>';
      }, 1500);

      setTimeout(api.done, 4200);
    }

    fig.addEventListener('pointerdown', down);
    fig.addEventListener('pointerup', release);
    fig.addEventListener('pointerleave', release);
    fig.addEventListener('pointercancel', release);
  },
};
