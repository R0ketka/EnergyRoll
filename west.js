/* EnergyRoll — мини-игра «Дикий Запад»: стена с плакатами «Разыскивается», выстрелы по очереди.
   Победитель выбран заранее, его плакат остаётся целым.
   Свой звук выстрела: положить файл shot.mp3 рядом с сайтом. */
'use strict';
(function () {
  const css = document.createElement('style');
  css.textContent = `
.modal-content.spinning:has(#spin-wanted:not([hidden])) { max-width: min(1400px, 97vw); max-height: 97vh; padding: 10px; }
#spin-wanted { width: 100%; max-width: 100%; }
#wanted-scene { width: 100%; position: relative; }
.west-canvas { display: block; margin: 0 auto; width: 100%; max-width: calc((97vh - 50px) * 16 / 9); height: auto; border-radius: 10px; background: #000; }`;
  document.head.appendChild(css);

  const W = 1600, H = 900, BAR = 56;
  const rnd = (a, b) => a + Math.random() * (b - a); // только для внешнего вида, победителя не выбирает
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  /* ---------- стена ---------- */
  function paintWall() {
    const c = make(W, H), x = c.getContext('2d');
    for (let px = 0; px < W;) {
      const w = rnd(105, 165), l = rnd(17, 27);
      const g = x.createLinearGradient(px, 0, px + w, 0);
      g.addColorStop(0, `hsl(24 42% ${l - 7}%)`); g.addColorStop(0.15, `hsl(27 45% ${l + 3}%)`);
      g.addColorStop(0.8, `hsl(25 40% ${l}%)`); g.addColorStop(1, `hsl(22 40% ${l - 9}%)`);
      x.fillStyle = g; x.fillRect(px, 0, w, H);
      // волокна
      for (let i = 0; i < 70; i++) {
        let gx = px + rnd(5, w - 5);
        x.strokeStyle = Math.random() < 0.6 ? `rgba(20,8,2,${rnd(0.1, 0.4)})` : `rgba(225,170,110,${rnd(0.04, 0.14)})`;
        x.lineWidth = rnd(0.5, 2.2); x.beginPath();
        let y = rnd(-100, H); x.moveTo(gx, y);
        const end = y + rnd(80, 420);
        while (y < end) { y += 24; gx += rnd(-1.6, 1.6); x.lineTo(gx, y); }
        x.stroke();
      }
      // сучки
      if (Math.random() < 0.65) {
        const kx = px + rnd(25, w - 25), ky = rnd(60, H - 60);
        for (let r = 22; r > 2; r -= 4) { x.strokeStyle = `rgba(25,10,3,${0.75 - r / 40})`; x.lineWidth = 2.5; x.beginPath(); x.ellipse(kx, ky, r * 0.55, r, 0, 0, Math.PI * 2); x.stroke(); }
        x.fillStyle = '#1c0d05'; x.beginPath(); x.ellipse(kx, ky, 4, 7, 0, 0, Math.PI * 2); x.fill();
      }
      // щель и гвозди
      x.fillStyle = '#0b0502'; x.fillRect(px + w - 3, 0, 5, H);
      for (const ny of [28 + BAR, H - BAR - 26]) {
        x.fillStyle = '#171311'; x.beginPath(); x.arc(px + w / 2, ny, 6, 0, 7); x.fill();
        x.fillStyle = 'rgba(255,240,220,.35)'; x.beginPath(); x.arc(px + w / 2 - 2, ny - 2, 2, 0, 7); x.fill();
      }
      px += w;
    }
    // пыль и царапины
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '230,200,160'},${rnd(0.03, 0.18)})`; x.fillRect(rnd(0, W), rnd(0, H), rnd(1, 3), rnd(1, 3)); }
    return c;
  }

  /* ---------- плакат ---------- */
  function paintPoster(name, w, h, bounty) {
    const c = make(w, h), x = c.getContext('2d');
    // рваный край
    x.beginPath(); x.moveTo(8, 8);
    for (let i = 8; i < w - 8; i += 14) x.lineTo(i, 6 + rnd(-4, 5));
    for (let i = 8; i < h - 8; i += 14) x.lineTo(w - 7 + rnd(-5, 4), i);
    for (let i = w - 8; i > 8; i -= 14) x.lineTo(i, h - 7 + rnd(-6, 4));
    for (let i = h - 8; i > 8; i -= 14) x.lineTo(7 + rnd(-4, 5), i);
    x.closePath(); x.save(); x.clip();
    x.fillStyle = '#d9bd87'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) {
      const sx = rnd(0, w), sy = rnd(0, h), r = rnd(12, 70), g = x.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `rgba(120,75,30,${rnd(0.08, 0.28)})`); g.addColorStop(1, 'rgba(120,75,30,0)');
      x.fillStyle = g; x.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(80,45,15,${rnd(0.04, 0.22)})`; x.fillRect(rnd(0, w), rnd(0, h), 1.5, 1.5); }
    const e = x.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, h * 0.68);
    e.addColorStop(0, 'rgba(90,50,15,0)'); e.addColorStop(1, 'rgba(70,35,8,.65)');
    x.fillStyle = e; x.fillRect(0, 0, w, h);

    const ink = '#2b170a';
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `900 ${h * 0.082}px Georgia, "Times New Roman", serif`; x.fillText('РАЗЫСКИВАЕТСЯ', w / 2, h * 0.1, w - 30);
    x.font = `700 ${h * 0.036}px Georgia, serif`; x.fillText('ЖИВЫМ ИЛИ МЁРТВЫМ', w / 2, h * 0.182, w - 30);
    // «фотография»: силуэт в шляпе
    const fx = w * 0.17, fy = h * 0.23, fw = w * 0.66, fh = h * 0.42, cx = w / 2;
    x.fillStyle = 'rgba(125,85,45,.45)'; x.fillRect(fx, fy, fw, fh);
    x.save(); x.beginPath(); x.rect(fx, fy, fw, fh); x.clip();
    x.fillStyle = '#4a2c16';
    x.beginPath(); x.ellipse(cx, fy + fh * 1.06, fw * 0.44, fh * 0.34, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(cx, fy + fh * 0.53, fw * 0.17, fh * 0.21, 0, 0, 7); x.fill();
    const tall = rnd(0.2, 0.3), brim = rnd(0.32, 0.44);
    x.beginPath(); x.ellipse(cx, fy + fh * 0.38, fw * brim, fh * 0.06, rnd(-0.08, 0.08), 0, 7); x.fill();
    x.beginPath(); x.moveTo(cx - fw * 0.2, fy + fh * 0.38);
    x.quadraticCurveTo(cx - fw * 0.22, fy + fh * (0.38 - tall), cx - fw * 0.06, fy + fh * (0.4 - tall));
    x.quadraticCurveTo(cx, fy + fh * (0.46 - tall), cx + fw * 0.06, fy + fh * (0.4 - tall));
    x.quadraticCurveTo(cx + fw * 0.22, fy + fh * (0.38 - tall), cx + fw * 0.2, fy + fh * 0.38); x.fill();
    x.fillStyle = '#8a2f1c'; x.beginPath(); // платок
    x.moveTo(cx - fw * 0.19, fy + fh * 0.7); x.lineTo(cx + fw * 0.19, fy + fh * 0.7); x.lineTo(cx, fy + fh * 0.93); x.fill();
    x.restore();
    x.strokeStyle = ink; x.lineWidth = 4; x.strokeRect(fx, fy, fw, fh); x.lineWidth = 1.5; x.strokeRect(fx - 6, fy - 6, fw + 12, fh + 12);

    let size = h * 0.105;
    do { x.font = `900 ${size}px Georgia, serif`; size -= 2; } while (x.measureText(name).width > w - 34 && size > 17);
    x.fillStyle = ink; x.fillText(name, cx, h * 0.745, w - 30);
    x.fillRect(w * 0.2, h * 0.81, w * 0.6, 2.5);
    x.font = `700 ${h * 0.04}px Georgia, serif`; x.fillText('НАГРАДА', cx, h * 0.855);
    x.font = `900 ${h * 0.075}px Georgia, serif`; x.fillText('$ ' + bounty, cx, h * 0.93);
    x.restore();
    return c;
  }

  /* дырка от пули рисуется прямо на плакате */
  function punch(p, hx, hy) {
    const x = p.img.getContext('2d');
    const burn = x.createRadialGradient(hx, hy, 6, hx, hy, 42);
    burn.addColorStop(0, 'rgba(20,8,0,.85)'); burn.addColorStop(1, 'rgba(20,8,0,0)');
    x.fillStyle = burn; x.fillRect(hx - 42, hy - 42, 84, 84);
    x.strokeStyle = 'rgba(30,12,2,.9)';
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + rnd(-0.2, 0.2), len = rnd(20, 62);
      x.lineWidth = rnd(0.8, 2.6); x.beginPath(); x.moveTo(hx, hy);
      x.lineTo(hx + Math.cos(a) * len * 0.55 + rnd(-5, 5), hy + Math.sin(a) * len * 0.55 + rnd(-5, 5));
      x.lineTo(hx + Math.cos(a) * len, hy + Math.sin(a) * len); x.stroke();
    }
    const star = (r, color) => {
      x.fillStyle = color; x.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, d = r * (i % 2 ? rnd(0.6, 0.8) : rnd(0.95, 1.25)); x.lineTo(hx + Math.cos(a) * d, hy + Math.sin(a) * d); }
      x.fill();
    };
    star(19, '#f0dcae'); star(14, '#5a3214'); star(10, '#050201');
  }

  /* попавший плакат темнеет один раз, а не фильтром в каждом кадре */
  function darken(img) {
    const x = img.getContext('2d');
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(12,8,6,.52)'; x.fillRect(0, 0, img.width, img.height);
    x.globalCompositeOperation = 'source-over';
  }
  function paintShadow(w, h) {
    const c = make(w + 80, h + 80), x = c.getContext('2d');
    x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = 24; x.shadowOffsetX = 2000; x.fillRect(40 - 2000, 40, w, h);
    return c;
  }
  // круговое затемнение в половинном разрешении
  function paintLight(cy, r0, r1, stops) {
    const c = make(W / 2, H / 2), x = c.getContext('2d');
    const g = x.createRadialGradient(W / 4, cy / 2, r0 / 2, W / 4, H / 4, r1 / 2);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    x.fillStyle = g; x.fillRect(0, 0, W / 2, H / 2);
    return c;
  }

  /* ---------- звук ---------- */
  function makeSound() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return { shot() {}, cock() {}, beat() {}, chord() {}, close() {} };
    const ac = new AC(); ac.resume && ac.resume();
    const out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const echo = ac.createDelay(1); echo.delayTime.value = 0.23;
    const back = ac.createGain(); back.gain.value = 0.32;
    const muffled = ac.createBiquadFilter(); muffled.type = 'lowpass'; muffled.frequency.value = 1300;
    echo.connect(muffled); muffled.connect(back); back.connect(echo); muffled.connect(out);
    let file = null;
    fetch('shot.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => b && ac.decodeAudioData(b)).then((b) => { file = b || null; }).catch(() => {});

    // выстрел идёт через мягкий фильтр, чтобы не было звона
    const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1500; soft.Q.value = 0.4; soft.connect(out);
    const hiss = (type, f0, f1, vol, dur, when = 0, wet = false) => {
      const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; f.type = type;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(soft); if (wet) g.connect(echo);
      s.start(t, Math.random()); s.stop(t + dur);
    };
    const tone = (type, f0, f1, vol, dur, when = 0) => {
      const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
    };
    // ветер
    const wind = ac.createBufferSource(), wf = ac.createBiquadFilter(), wg = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
    wind.buffer = noise; wind.loop = true; wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 1.4; wg.gain.value = 0.07;
    lfo.frequency.value = 0.17; depth.gain.value = 180; lfo.connect(depth); depth.connect(wf.frequency);
    wind.connect(wf); wf.connect(wg); wg.connect(out); wind.start(); lfo.start();

    return {
      shot() {
        if (file) { const s = ac.createBufferSource(); s.buffer = file; s.connect(out); s.start(); }
        else {
          hiss('lowpass', 1600, 110, 1.6, 0.6, 0, true);     // глухой раскат
          tone('sine', 120, 32, 1.5, 0.45);                  // низкий удар
          hiss('lowpass', 500, 90, 0.9, 0.9, 0.02, true);    // гул
        }
        hiss('bandpass', 600, 280, 0.45, 0.1, 0.08);         // стук по дереву
      },
      cock() { hiss('bandpass', 1300, 1000, 0.45, 0.04); hiss('bandpass', 900, 700, 0.55, 0.06, 0.13); },
      beat() { tone('sine', 75, 40, 0.9, 0.18); tone('sine', 65, 36, 0.6, 0.18, 0.24); },
      chord() { [146.8, 220, 293.7, 370].forEach((f, i) => { tone('sawtooth', f, f * 0.995, 0.05, 2.6, i * 0.09); tone('triangle', f * 2, f * 2, 0.07, 2.2, i * 0.09); }); },
      close() { try { ac.close(); } catch (e) {} },
    };
  }

  /* ---------- игра ---------- */
  window.playWanted = async function (pool, winnerLogin, winnerName) {
    const view = document.getElementById('spin-wanted'), scene = document.getElementById('wanted-scene');
    if (!view || !scene) return;
    document.querySelectorAll('#modal-spin > .spin-view').forEach((v) => { v.hidden = true; });
    view.hidden = false; scene.innerHTML = '';
    const canvas = make(W * 0.8, H * 0.8); canvas.className = 'west-canvas'; scene.append(canvas);
    const ctx = canvas.getContext('2d', { alpha: false });
    const runId = ++ngRunId;
    const alive = () => runId === ngRunId && !spinCancel;
    const sound = makeSound();

    const list = xgList(pool, winnerLogin, 8);
    const n = list.length, cols = n <= 4 ? n : Math.ceil(n / 2), rows = n <= 4 ? 1 : 2;
    const ph = rows === 1 ? 500 : 366, pw = Math.round(ph * 0.71), gapX = Math.min(80, (W - 160 - cols * pw) / Math.max(1, cols - 1));
    const posters = list.map((login, i) => {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
      const rowW = inRow * pw + (inRow - 1) * gapX;
      return {
        login, img: paintPoster(ngName(login, 16), pw, ph, (1 + secureRandomInt(99)) * 100),
        x: (W - rowW) / 2 + (i % cols) * (pw + gapX) + pw / 2,
        y: rows === 1 ? (H - ph) / 2 : BAR + 18 + row * (ph + 22),
        rot: rnd(-0.035, 0.035), hit: null, hx: 0, hy: 0, side: 1,
      };
    });
    const winner = posters.find((p) => p.login === winnerLogin);
    const victims = xgShuffle(posters.filter((p) => p !== winner));

    const wall = paintWall();
    const shadow = paintShadow(pw, ph);
    const vignette = paintLight(H * 0.42, H * 0.2, W * 0.62, [[0, 'rgba(255,170,70,.08)'], [0.55, 'rgba(40,15,0,.22)'], [1, 'rgba(0,0,0,.85)']]);
    const spot = paintLight(H / 2, 170, 640, [[0, 'rgba(255,200,110,.14)'], [0.45, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.85)']]);

    const cam = { x: W / 2, y: H / 2, z: 1 }, goal = { x: W / 2, y: H / 2, z: 1 };
    let parts = [], flash = 0, shake = 0, dim = 0, finale = 0, caption = 'Все в розыске…', last = null;
    const dust = Array.from({ length: 25 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.8, 2.6), v: rnd(6, 24) }));
    const look = (p, z) => { goal.x = p ? p.x : W / 2; goal.y = p ? p.y + ph / 2 : H / 2; goal.z = z; };

    const draw = (now) => {
      if (!alive() || view.hidden) { sound.close(); return; }
      const dt = last === null ? 0.016 : Math.min(0.05, (now - last) / 1000); last = now;
      const k = 1 - Math.pow(0.08, dt);
      cam.x += (goal.x - cam.x) * k; cam.y += (goal.y - cam.y) * k; cam.z += (goal.z - cam.z) * k;
      flash = Math.max(0, flash - dt * 5); shake = Math.max(0, shake - dt * 3.2);
      if (finale) finale = Math.min(1, finale + dt * 0.8);

      ctx.setTransform(0.8, 0, 0, 0.8, 0, 0);
      ctx.save();
      const hw = W / 2 / cam.z, hh = H / 2 / cam.z;
      // в финале камера встаёт точно на победителя, даже если его плакат с краю
      const clx = Math.max(hw, Math.min(W - hw, cam.x)), cly = Math.max(hh, Math.min(H - hh, cam.y));
      const vx = clx + (cam.x - clx) * finale, vy = cly + (cam.y - cly) * finale;
      ctx.translate(W / 2 + rnd(-1, 1) * shake * 22, H / 2 + rnd(-1, 1) * shake * 22);
      ctx.scale(cam.z, cam.z); ctx.translate(-vx, -vy);
      // стена; соседние куски рисуются, только когда попадают в кадр
      for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
        const wx = ox * W - 15, wy = oy * H - 15;
        if (wx + W + 30 <= vx - hw - 25 || wx >= vx + hw + 25 || wy + H + 30 <= vy - hh - 25 || wy >= vy + hh + 25) continue;
        if ((ox || oy) && Math.abs(vx - W / 2) + hw <= W / 2 && Math.abs(vy - H / 2) + hh <= H / 2 && !shake) continue;
        ctx.drawImage(wall, wx, wy, W + 30, H + 30);
      }

      for (const p of posters) {
        let rot = p.rot, drop = 0;
        if (p.hit !== null) { // сорвался с одного гвоздя и качается
          const t = (now - p.hit) / 1000;
          rot += p.side * (0.17 * (1 - Math.exp(-t * 5)) + Math.sin(t * 9) * 0.1 * Math.exp(-t * 2.2));
          drop = Math.min(10, t * 30);
        }
        ctx.save();
        ctx.translate(p.x - p.side * pw * 0.42, p.y + 14 + drop); ctx.rotate(rot); ctx.translate(p.side * pw * 0.42, -14);
        ctx.drawImage(shadow, -pw / 2 - 40, -28);
        ctx.drawImage(p.img, -pw / 2, 0);
        for (const s of p.hit === null ? [-1, 1] : [-p.side]) {
          ctx.fillStyle = '#1d1815'; ctx.beginPath(); ctx.arc(s * pw * 0.42, 14, 6.5, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,240,220,.45)'; ctx.beginPath(); ctx.arc(s * pw * 0.42 - 2, 12, 2, 0, 7); ctx.fill();
        }
        ctx.restore();
      }
      for (const q of parts) {
        q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; q.a += q.va * dt;
        const o = Math.max(0, Math.min(1, q.life / q.max));
        if (q.smoke) {
          q.r += 70 * dt; ctx.fillStyle = `rgba(190,170,145,${o * 0.16})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill();
        } else {
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a); ctx.globalAlpha = o; ctx.fillStyle = q.color; ctx.fillRect(-q.r, -q.r / 4, q.r * 2, q.r / 2); ctx.restore();
        }
      }
      parts = parts.filter((q) => q.life > 0);
      ctx.restore();

      // свет: тёплое пятно и тени по краям
      ctx.drawImage(vignette, 0, 0, W, H);
      if (dim) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, 0, W, H); }
      if (finale) { ctx.globalAlpha = finale; ctx.drawImage(spot, 0, 0, W, H); ctx.globalAlpha = 1; }
      for (const m of dust) {
        m.x += m.v * dt; m.y += Math.sin(now / 900 + m.r * 9) * 8 * dt; if (m.x > W) m.x = -5;
        ctx.fillStyle = 'rgba(255,215,150,.22)'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 7); ctx.fill();
      }
      if (flash) { ctx.fillStyle = `rgba(255,225,160,${flash * 0.75})`; ctx.fillRect(0, 0, W, H); }
      // киношные чёрные полосы и подпись
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, BAR); ctx.fillRect(0, H - BAR, W, BAR);
      ctx.fillStyle = finale ? '#ffd58a' : '#e8d3a8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'italic 700 30px Georgia, serif'; ctx.fillText(caption, W / 2, H - BAR / 2, W - 60);
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);

    const wait = async (ms) => { await sleep(ms); return alive(); };
    const shoot = (p) => {
      p.hx = pw * rnd(0.3, 0.7); p.hy = ph * rnd(0.3, 0.6); p.side = Math.random() < 0.5 ? -1 : 1;
      const x = p.x - pw / 2 + p.hx, y = p.y + p.hy;
      punch(p, p.hx, p.hy); darken(p.img); p.hit = performance.now();
      sound.shot(); flash = 1; shake = 1;
      for (let i = 0; i < 34; i++) {
        const a = rnd(0, Math.PI * 2), s = rnd(90, 620), life = rnd(0.4, 1.1);
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 180, g: 1300, a, va: rnd(-14, 14), r: rnd(3, 11), life, max: life, color: i % 3 ? '#b98a52' : '#e6cf9c' });
      }
      for (let i = 0; i < 7; i++) parts.push({ smoke: true, x: x + rnd(-12, 12), y: y + rnd(-12, 12), vx: rnd(-25, 25), vy: rnd(-55, -10), g: 0, a: 0, va: 0, r: rnd(10, 22), life: 1.6, max: 1.6 });
    };

    if (!await wait(2200)) return;
    for (let i = 0; i < victims.length; i++) {
      const p = victims[i], left = victims.length - i;
      if (left === 1) { // финальная дуэль: камера мечется между двумя
        caption = 'Остались двое…'; dim = 1;
        for (const [t, z] of [[p, 1.35], [winner, 1.35], [p, 1.45], [winner, 1.45], [null, 1.08]]) {
          look(t, z); sound.beat(); if (!await wait(1050)) return;
        }
        look(p, 1.5); sound.cock(); if (!await wait(1500)) return;
      } else {
        caption = `Осталось в розыске: ${left + 1}`;
        look(p, left <= 3 ? 1.3 : 1.1);
        if (left <= 3) sound.beat();
        if (!await wait(left <= 3 ? 1100 : 550)) return;
        sound.cock();
        if (!await wait(left <= 3 ? 700 : 400)) return;
      }
      shoot(p);
      if (!await wait(left <= 3 ? 1300 : 800)) return;
      look(null, 1);
    }
    caption = '…'; if (!await wait(900)) return;
    finale = 0.01; look(winner, rows === 1 ? 1.5 : 1.9); sound.chord();
    caption = '★ Победитель: ' + winnerName + ' ★';
    if (!await wait(4500)) return;
    view.hidden = true; // цикл отрисовки увидит это и выключит звук
  };
})();