import * as A from '../audio.js';

export default {
  id: 'bell',
  hint: '点钟的正中间，再点侧面。',
  mount(root, api) {
    root.innerHTML = `
      <div class="mini g-bell">
        <div class="bell-obj">
          <img class="bell-photo" src="assets/cards/bell-object.webp" alt="编钟：钟体合瓦形，两面各有枚，中间是正鼓部">
          <div class="hot-zone center" data-p="center"><span class="zone-label">正鼓部</span></div>
          <div class="hot-zone side" data-p="side"><span class="zone-label">侧鼓部</span></div>
        </div>
        <p class="mini-hint">点钟的正中间，再点侧面。</p>
        <p class="mini-note">正鼓部＝钟正面中间那一块　侧鼓部＝侧面靠下那一块</p>
      </div>`;
    const heard = new Set();
    const obj = root.querySelector('.bell-obj');
    const hint = root.querySelector('.mini-hint');

    root.querySelectorAll('.hot-zone').forEach(z => {
      z.addEventListener('click', () => {
        const part = z.dataset.p;
        A.bell(part);
        heard.add(part);
        z.classList.add('on');
        obj.classList.add('hit');
        setTimeout(() => obj.classList.remove('hit'), 180);

        const r = document.createElement('div');
        r.className = 'bell-ripple';
        z.appendChild(r);
        setTimeout(() => r.remove(), 1200);

        if (heard.size === 1) {
          hint.innerHTML = part === 'center'
            ? '这是正鼓音。再换一个位置敲。'
            : '这是侧鼓音。再敲一次正中间。';
        }
        if (heard.size === 2) {
          hint.innerHTML = '一个钟，两个音，差三度——这叫<b>一钟双音</b>。';
          setTimeout(() => api.done(), 1200);
        }
      });
    });
  },
};
