import * as A from '../audio.js';

// 封缄：长按三秒，把封泥压出印子
export default {
  id: 'seal',
  hint: '按住封泥，压下去。',
  mount(root, api) {
    root.innerHTML = `
      <div class="mini g-seal">
        <div class="seal-tablet">
          <div class="seal-planks"></div>
          <div class="seal-cover"></div>
          <div class="seal-cord h"></div>
          <div class="seal-cord v"></div>
          <div class="seal-slot"></div>
          <div class="seal-clay" id="clay">
            <div class="seal-ring" id="ring" style="--p:0"></div>
            <div class="seal-face" id="face">衷</div>
          </div>
        </div>
        <p class="mini-hint" id="hint">按住封泥，压下去。</p>
      </div>`;

    const clay = root.querySelector('#clay');
    const face = root.querySelector('#face');
    const ring = root.querySelector('#ring');
    const hint = root.querySelector('#hint');

    let pressing = false, t0 = 0, raf = 0, prog = 0, done = false;

    const start = e => {
      if (done) return;
      e.preventDefault();
      pressing = true;
      t0 = performance.now() - prog * 30; // 保留已压进度
      clay.classList.add('press');
      A.tick(160, 0.04, 0.2);
      raf = requestAnimationFrame(loop);
    };
    const end = () => {
      if (done) return;
      pressing = false;
      clay.classList.remove('press');
      cancelAnimationFrame(raf);
      if (prog > 0 && prog < 100) hint.textContent = '印痕太浅，再压一会儿。';
    };

    function loop(now) {
      if (!pressing) return;
      prog = Math.min(100, (now - t0) / 30);
      ring.style.setProperty('--p', prog);
      face.style.opacity = (0.35 + prog / 100 * 0.65).toFixed(2);
      if (prog >= 45) face.classList.add('on');
      if (prog >= 100 && !done) {
        done = true;
        clay.classList.remove('press');
        hint.innerHTML = '<b>印压上了。</b>';
        A.tick(320, 0.06, 0.6);
        setTimeout(() => api.done(), 900);
        return;
      }
      raf = requestAnimationFrame(loop);
    }

    clay.addEventListener('pointerdown', start);
    clay.addEventListener('pointerup', end);
    clay.addEventListener('pointercancel', end);
    clay.addEventListener('pointerleave', end);
    clay.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  },
};
