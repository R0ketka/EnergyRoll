/* EnergyRoll — мини-игра «Светофор»: на зелёный бегут, на красный замирают.
   Кто шевельнулся на красный, выбывает. До финиша добегает победитель (он выбран заранее). */
'use strict';
(function () {
  const css = document.createElement('style');
  css.textContent = `
.modal-content.spinning:has(#spin-trafficlight:not([hidden])) { max-width: min(1300px, 97vw); max-height: 97vh; padding: 10px; }
#spin-trafficlight { width: 100%; max-width: 100%; }
.tl-canvas { display: block; margin: 0 auto; width: 100%; max-width: calc((97vh - 50px) * 16 / 9); height: auto; border-radius: 12px; }`;
  document.head.appendChild(css);

  const W = 1280, H = 720, TOP = 170, START = 190, FINISH = 1150;
  const SHIRTS = ['#ff5a6e', '#4da3ff', '#3ddc84', '#ffd23f', '#d77bff', '#ff9f43', '#2ee6d6', '#f368e0'];
  const rnd = (a, b) => a + Math.random() * (b - a); // только внешний вид

  window.playTrafficLight = async function (pool, winnerLogin, winnerName) {
    const view = document.getElementById('spin-trafficlight'), scene = document.getElementById('trafficlight-scene');
    if (!view || !scene) return;
    document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
    view.hidden = false; scene.innerHTML = '';
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; canvas.className = 'tl-canvas';
    scene.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const runId = ++ngRunId;
    const alive = () => runId === ngRunId && !spinCancel;

    const list = xgList(pool, winnerLogin, 10);
    const n = list.length, lane = (H - TOP - 10) / n;
    const runners = list.map((login, i) => ({
      name: ngName(login, 14), color: SHIRTS[i % SHIRTS.length], y: TOP + lane * (i + 0.82),
      x: START, from: START, to: START, t0: 0, dur: 1, moving: false, out: 0, phase: rnd(0, 6), winner: login === winnerLogin,
    }));
    const size = Math.min(1.15, lane / 62);
    let light = 'yellow', caption = 'Приготовились…', done = false;

    const go = (r, x, ms) => { r.from = r.x; r.to = x; r.t0 = performance.now(); r.dur = ms; r.moving = true; };

    function person(r, now) {
      ctx.save(); ctx.translate(r.x, r.y); ctx.scale(size, size);
      const swing = r.moving && !r.out ? Math.sin(now / 70 + r.phase) : 0;
      if (r.out) {
        const k = Math.min(1, (now - r.out) / 350);
        ctx.translate(0, -6 * k); ctx.rotate(-Math.PI / 2 * k); ctx.globalAlpha = 0.55;
      }
      ctx.lineCap = 'round'; ctx.strokeStyle = r.out ? '#777' : '#1d2433'; ctx.lineWidth = 6;
      ctx.beginPath(); // ноги и руки
      ctx.moveTo(0, -18); ctx.lineTo(swing * 13, 0); ctx.moveTo(0, -18); ctx.lineTo(-swing * 13, 0); ctx.stroke();
      ctx.strokeStyle = r.out ? '#888' : r.color; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(3, -34); ctx.stroke();
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(2, -32); ctx.lineTo(-swing * 14 + 3, -20); ctx.moveTo(2, -32); ctx.lineTo(swing * 14 + 3, -20); ctx.stroke();
      ctx.fillStyle = r.out ? '#aaa' : '#ffd9bf'; ctx.beginPath(); ctx.arc(4, -47, 9, 0, 7); ctx.fill();
      ctx.restore();
      ctx.font = '800 17px sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.75)';
      const tx = r.x - 24 * size, ty = r.y - 22 * size;
      ctx.strokeText(r.name, tx, ty); ctx.fillStyle = r.out ? '#8d93a5' : '#fff'; ctx.fillText(r.name, tx, ty);
      if (r.out) { ctx.fillStyle = '#ff3b4f'; ctx.font = '900 24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✖', r.x + 24 * size, r.y - 26 * size); }
    }

    function draw(now) {
      if (!alive() || view.hidden) return;
      const sky = ctx.createLinearGradient(0, 0, 0, TOP);
      sky.addColorStop(0, '#111a33'); sky.addColorStop(1, '#2b3a63');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#3a3f4b'; ctx.fillRect(0, TOP, W, H - TOP);
      ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2; ctx.setLineDash([22, 18]);
      for (let i = 1; i < n; i++) { ctx.beginPath(); ctx.moveTo(0, TOP + lane * i); ctx.lineTo(W, TOP + lane * i); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff'; ctx.fillRect(START + 16, TOP, 4, H - TOP);
      for (let y = TOP, i = 0; y < H; y += 20, i++) for (let j = 0; j < 2; j++) { // клетчатый финиш
        ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff'; ctx.fillRect(FINISH + j * 20, y, 20, 20);
      }
      if (light === 'red') { ctx.fillStyle = 'rgba(255,40,60,.12)'; ctx.fillRect(0, TOP, W, H - TOP); }
      // светофор
      ctx.fillStyle = '#0b0d14'; ctx.beginPath(); ctx.roundRect(W / 2 - 135, 14, 270, 92, 22); ctx.fill();
      [['red', '#ff3b4f'], ['yellow', '#ffd23f'], ['green', '#2ee66b']].forEach(([id, color], i) => {
        ctx.save(); if (light === id) { ctx.shadowColor = color; ctx.shadowBlur = 40; }
        ctx.fillStyle = light === id ? color : '#2a2e3a';
        ctx.beginPath(); ctx.arc(W / 2 - 80 + i * 80, 60, 30, 0, 7); ctx.fill(); ctx.restore();
      });
      ctx.fillStyle = light === 'red' ? '#ff7381' : light === 'green' ? '#6bffa0' : '#ffe27a';
      ctx.font = '900 34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(caption, W / 2, 138, W - 40);
      for (const r of runners) {
        if (r.moving) {
          const k = Math.min(1, (now - r.t0) / r.dur);
          r.x = r.from + (r.to - r.from) * k;
          if (k >= 1) r.moving = false;
        }
        person(r, now);
      }
      if (done) {
        const w = runners.find((r) => r.winner);
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(w.x, w.y - 26 * size, 40 + Math.sin(now / 150) * 4, 0, 7); ctx.stroke();
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);

    const wait = async (ms) => { await sleep(ms); return alive(); };
    if (!await wait(900)) return;

    const victims = xgShuffle(runners.filter((r) => !r.winner));
    const rounds = Math.max(1, Math.min(3, victims.length));
    const span = FINISH - START;
    for (let k = 0; k < rounds; k++) {
      light = 'green'; caption = 'ЗЕЛЁНЫЙ — БЕГИ!';
      for (const r of runners) if (!r.out) go(r, START + span * ((k + 1) / (rounds + 1)) * rnd(0.86, 1.08), 1500 * rnd(0.85, 1));
      if (!await wait(1500)) return;
      light = 'red'; caption = 'КРАСНЫЙ — ЗАМРИ!';
      // выбывающих делим поровну между раундами, к последнему остаётся только победитель
      const caught = victims.splice(0, Math.ceil(victims.length / (rounds - k)));
      caught.forEach((r, i) => go(r, r.x + rnd(24, 48), 300 + i * 120));
      for (let i = 0; i < caught.length; i++) {
        if (!await wait(i ? 120 : 420)) return;
        caught[i].out = performance.now(); caught[i].moving = false;
      }
      if (!await wait(800)) return;
    }
    light = 'green'; caption = 'ФИНАЛЬНЫЙ РЫВОК!';
    go(runners.find((r) => r.winner), FINISH + 30, 1800);
    if (!await wait(1900)) return;
    done = true; caption = '🏁 ФИНИШ: ' + winnerName;
    if (!await wait(1400)) return;
    view.hidden = true;
  };
})();