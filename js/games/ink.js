import * as A from '../audio.js';

// 研墨：整块场景当画面（s02 营帐研墨图），不摆道具卡片。
// 版式照参考动图——左上标题行、砚台外一圈顺时针箭头、底部胶囊进度条。
// 两条进度在赛跑：墨（金）往上追，手冷（青）往上逼。
// 磨得比冷得慢，手先冻僵，墨没化开，得重来一遍。
const FULL = 100;

// s02 场景图（1600×900）里那方砚台的位置
const STONE = { x: 785, y: 682 };

export default {
  id: 'ink',
  hint: '按住砚台，顺时针转圈。',
  mount(root, api) {
    root.innerHTML = `
      <div class="mini g-ink">
        <div class="ink-head">
          <h3>研墨</h3><i class="ink-sep"></i>
          <p>按住砚台顺时针研墨。动作要快些，手冻僵了就得重来。</p>
        </div>

        <div class="ink-touch" id="stone" role="application" aria-label="按住并顺时针转圈研磨"></div>

        <div class="ink-gauge">
          <div class="cold" id="coldRow">
            <span>手冷</span>
            <i class="ctrack"><i class="cfill" id="fCold"></i></i>
          </div>
          <div class="ink-track">
            <i class="ifill" id="fInk"></i>
            <b class="knob" id="knob"></b>
          </div>
          <p class="mini-hint" id="hint">按住砚台，顺时针转圈。</p>
        </div>
      </div>`;

    // 画面层：和场景背景图共用 1600×900 坐标系（cover 对齐），
    // 挂在 #app 上，draw() 重绘时自动清掉。
    const fx = document.createElement('div');
    fx.className = 'ink-fx';
    fx.innerHTML = `
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="inkPoolG" cx="50%" cy="42%" r="62%">
            <stop offset="0" stop-color="#04060a"/>
            <stop offset="64%" stop-color="#0a0e0c"/>
            <stop offset="100%" stop-color="#0a0e0c" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <ellipse id="pool" cx="${STONE.x}" cy="${STONE.y}" rx="88" ry="27"
                 fill="url(#inkPoolG)" opacity=".25"/>
        <ellipse class="ink-arc" cx="${STONE.x}" cy="678" rx="112" ry="56"/>
        <ellipse class="ink-flow" cx="${STONE.x}" cy="678" rx="112" ry="56"/>
        <path class="ink-tip" d="M823.3 730.6 L858.3 727.5 L852.1 710.5 Z"/>
      </svg>`;
    (root.closest('.stage') || root).parentElement.appendChild(fx);

    const stone = root.querySelector('#stone');
    const pool = fx.querySelector('#pool');
    const fInk = root.querySelector('#fInk');
    const knob = root.querySelector('#knob');
    const fCold = root.querySelector('#fCold');
    const coldRow = root.querySelector('#coldRow');
    const hint = root.querySelector('#hint');

    let conc = 12;          // 墨浓度
    let cold = 0;           // 手冷
    let elapsed = 0;        // 累计研磨时长
    let armed = false;      // 碰过砚台，手才开始冷
    let holding = false;
    let dead = false, finished = false;

    let lastAngle = null;
    let acc = 0;            // 本帧累计角度（带符号）
    let cur = 0;            // 平滑后的转速 rad/s
    let rubAt = 0, chillAt = 0, said = '';
    let raf = 0;
    let last = performance.now();

    // 背景图是 cover 铺满的，砚台在屏幕上的位置要跟着算
    function stoneCenter() {
      const W = innerWidth, H = innerHeight;
      const s = Math.max(W / 1600, H / 900);
      return {
        x: (W - 1600 * s) / 2 + STONE.x * s,
        y: (H - 900 * s) / 2 + STONE.y * s,
      };
    }
    const angleOf = e => {
      const c = stoneCenter();
      return Math.atan2(e.clientY - c.y, e.clientX - c.x);
    };
    const say = t => { if (t !== said) { said = t; hint.textContent = t; } };

    stone.addEventListener('pointerdown', e => {
      if (dead || finished) return;
      armed = true;
      holding = true;
      lastAngle = angleOf(e);
      try { stone.setPointerCapture(e.pointerId); } catch (_) {}
      A.unlock();
    });

    stone.addEventListener('pointermove', e => {
      if (!holding || dead || finished) return;
      const a = angleOf(e);
      let d = a - lastAngle;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      lastAngle = a;
      acc += d;
    });

    const stop = () => { holding = false; lastAngle = null; };
    stone.addEventListener('pointerup', stop);
    stone.addEventListener('pointercancel', stop);

    function paint() {
      fInk.style.width = conc + '%';
      knob.style.left = (2 + conc * 0.96) + '%';
      fCold.style.width = cold + '%';
      coldRow.classList.toggle('warn', cold > 26 && cold > conc);
      pool.setAttribute('opacity', (0.22 + conc / 100 * 0.68).toFixed(2));
      stone.classList.toggle('turn', cur > 1.2);
    }

    function finish() {
      finished = true;
      holding = false;
      say('墨化开了。');
      A.tick(700, 0.055, 0.5);
      setTimeout(() => api.done(), 720);
    }

    function die() {
      dead = true;
      holding = false;
      cur = 0;
      A.tick(130, 0.07, 0.5);
      fx.style.opacity = '.18';
      const box = document.createElement('div');
      box.className = 'ink-fail';
      box.innerHTML =
        '<b>手冻僵了</b>' +
        '<small>手冻僵了，墨还没磨开。<br>再试一次，动作快些。</small>' +
        '<button type="button" id="retry">重新研墨</button>';
      root.querySelector('.g-ink').appendChild(box);
      box.querySelector('#retry').onclick = reset;
    }

    function reset() {
      conc = 12; cold = 0; elapsed = 0; cur = 0; acc = 0;
      armed = false; holding = false; lastAngle = null;
      dead = false;
      said = '';
      fx.style.opacity = '';
      root.querySelector('.ink-fail')?.remove();
      coldRow.classList.remove('warn');
      say('按住砚台，顺时针转圈。');
      paint();
    }

    function loop(now) {
      const dt = Math.min((now - last) / 1000, 0.12);
      last = now;

      if (!dead && !finished) {
        // 带符号的角速度：顺时针为正，逆时针打折
        const raw = acc / Math.max(dt, 0.001);
        acc = 0;
        const target = raw > 0 ? raw : Math.abs(raw) * 0.42;
        if (Math.abs(raw) > 0.6) cur += (target - cur) * Math.min(1, dt * 12);
        else cur *= Math.max(0, 1 - dt * 7);

        const grinding = holding && cur > 1.2;
        if (grinding) {
          elapsed += dt;
          conc += cur * 5.0 * dt;
          const gap = 150 - Math.min(80, cur * 12);
          if (now - rubAt > gap) { A.rub(Math.min(1, cur / 5)); rubAt = now; }
        }
        // 手冷：一碰砚台就开始，越磨越冷，也越冷越快
        if (armed) cold += (8.5 + elapsed * 1.5 + (grinding ? 2.2 : 0)) * dt;

        conc = Math.min(FULL, conc);
        cold = Math.min(FULL, cold);

        if (conc >= FULL) { finish(); paint(); }
        else if (cold >= FULL) { die(); paint(); }
        else {
          if (grinding && cur < 2) say('跟着箭头，再快些。');
          else if (grinding && conc > 82) say('快了，别停。');
          else if (grinding && conc > 45) say('墨色在变深。');
          else if (grinding) say('再快一点。');
          else if (!holding) say('按住砚台，顺时针转圈。');
          else say('顺着箭头，别停。');
          if (cold > 72 && now - chillAt > 900) { A.tick(250, 0.014, 0.08); chillAt = now; }
          paint();
        }
      }

      if (!finished) raf = requestAnimationFrame(loop);
    }
    paint();
    raf = requestAnimationFrame(loop);
  },
};
