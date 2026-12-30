/* EnergyRoll — мини-игра «Апгрейд»: круг с секторами участников и стрелка по краю.
   Стример нажимает кнопку, стрелка крутится и останавливается на победителе (он выбран заранее). */
'use strict';
(function () {
  const css = document.createElement('style');
  css.textContent = `
.modal-content.spinning:has(#spin-upgrade:not([hidden])) { max-width: min(900px, 97vw); max-height: 97vh; }
#spin-upgrade { width: 100%; max-width: 100%; }
#upgrade-scene { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.upg-title { font-size: 26px; font-weight: 900; letter-spacing: 6px; color: #fff; text-shadow: 0 0 18px #7c5cff; }
.upg-canvas { width: min(100%, 70vh); height: auto; aspect-ratio: 1; }
.upg-go { min-width: 260px; padding: 15px 30px; font-size: 18px; font-weight: 900; letter-spacing: 1px; color: #fff; border: 0; border-radius: 14px; cursor: pointer; background: linear-gradient(135deg, #7c5cff, #e63888); box-shadow: 0 8px 26px rgba(124,92,255,.5); }
.upg-go:disabled { opacity: .5; cursor: default; }`;
  document.head.appendChild(css);

  const S = 900, C = S / 2, R = 390;
  const COLORS = ['#5b3fd1', '#2b2350', '#8b2f7d', '#1f3a68'];

  window.playUpgrade = async function (pool, winnerLogin, winnerName) {
    const view = document.getElementById('spin-upgrade'), scene = document.getElementById('upgrade-scene');
    if (!view || !scene) return;
    document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
    view.hidden = false; scene.innerHTML = '';
    const runId = ++ngRunId;
    const alive = () => runId === ngRunId && !spinCancel;

    const list = xgList(pool, winnerLogin, 24); // больше 24 секторов ники уже не прочитать
    const n = list.length, step = (Math.PI * 2) / n, win = list.indexOf(winnerLogin);

    const title = document.createElement('div'); title.className = 'upg-title'; title.textContent = 'АПГРЕЙД';
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = S; canvas.className = 'upg-canvas';
    const go = document.createElement('button'); go.type = 'button'; go.className = 'upg-go'; go.textContent = '▲ АПГРЕЙДНУТЬ';
    scene.append(title, canvas, go);
    const ctx = canvas.getContext('2d');

    // секторы с никами рисуются один раз
    const disc = document.createElement('canvas'); disc.width = disc.height = S;
    const d = disc.getContext('2d');
    list.forEach((login, i) => {
      const a = -Math.PI / 2 + i * step, mid = a + step / 2;
      d.fillStyle = COLORS[i === n - 1 && n % 4 === 1 ? 2 : i % 4];
      d.beginPath(); d.moveTo(C, C); d.arc(C, C, R, a, a + step); d.closePath(); d.fill();
      if (n > 1) { d.strokeStyle = 'rgba(255,255,255,.28)'; d.lineWidth = 2; d.stroke(); }
      d.save(); d.translate(C, C); d.fillStyle = '#fff';
      d.font = `800 ${Math.max(20, Math.min(34, 560 / n))}px sans-serif`; d.textBaseline = 'middle';
      // на левой половине ник переворачивается, чтобы не читался вверх ногами
      const left = Math.cos(mid) < -1e-6;
      d.rotate(left ? mid + Math.PI : mid);
      d.textAlign = left ? 'left' : 'right';
      d.fillText(ngName(login, 16), left ? -(R - 20) : R - 20, 0, R - 110);
      d.restore();
    });

    let angle = 0, lit = -1; // angle — сколько стрелка прошла от верхней точки по часовой
    const under = () => Math.floor(((angle % (Math.PI * 2)) / step)) % n;
    function draw() {
      ctx.clearRect(0, 0, S, S);
      ctx.drawImage(disc, 0, 0);
      if (lit >= 0) {
        const a = -Math.PI / 2 + lit * step;
        ctx.fillStyle = 'rgba(255,255,255,.24)'; ctx.beginPath(); ctx.moveTo(C, C); ctx.arc(C, C, R, a, a + step); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#7c5cff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(C, C, R + 6, 0, 7); ctx.stroke();
      for (let i = 0; i < 60; i++) { // деления по ободу
        const a = (i / 60) * Math.PI * 2;
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.beginPath();
        ctx.moveTo(C + Math.cos(a) * (R + 16), C + Math.sin(a) * (R + 16));
        ctx.lineTo(C + Math.cos(a) * (R + 26), C + Math.sin(a) * (R + 26)); ctx.stroke();
      }
      ctx.fillStyle = '#140f26'; ctx.strokeStyle = '#7c5cff'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(C, C, 70, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 54px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('▲', C, C - 3);
      // стрелка едет по краю, остриём внутрь
      ctx.save(); ctx.translate(C, C); ctx.rotate(angle);
      ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 22; ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#1b0f13'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -(R - 34)); ctx.lineTo(-28, -(R + 46)); ctx.lineTo(0, -(R + 30)); ctx.lineTo(28, -(R + 46)); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    draw();

    await new Promise((resolve) => go.addEventListener('click', resolve, { once: true }));
    if (!alive()) return;
    go.disabled = true; go.textContent = 'Апгрейд…';

    // останавливаемся внутри сектора победителя, не на самой границе
    const stop = Math.PI * 2 * 7 + (win + 0.15 + secureRandomInt(70) / 100) * step;
    await new Promise((resolve) => {
      let start = null;
      const tick = (t) => {
        if (!alive()) return resolve();
        if (start === null) start = t;
        const k = Math.min(1, (t - start) / 8000);
        angle = stop * (1 - Math.pow(1 - k, 4));
        lit = under(); draw();
        if (k < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    if (!alive()) return;
    title.textContent = 'УСПЕХ: ' + winnerName;
    title.style.letterSpacing = '1px'; go.textContent = '★ Победитель';
    await sleep(2500);
    if (alive()) view.hidden = true;
  };
})();