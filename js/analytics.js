/*
 * analytics.js — Module Trading Analytics.
 * Trực quan hoá hiệu suất từ Trade Journal: equity curve (R), winrate luỹ kế, phân bổ vùng & phiên.
 * Biểu đồ vẽ thuần Canvas API (offline).
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  function setupCanvas(canvas, h) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 400;
    canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function lineChart(canvas, series, opts) {
    opts = opts || {};
    const { ctx, w, h } = setupCanvas(canvas, opts.height || 220);
    const padL = 40, padR = 12, padT = 14, padB = 24;
    const pw = w - padL - padR, ph = h - padT - padB;
    if (series.length < 1) { empty(ctx, w, h); return; }
    let min = Math.min(...series, 0), max = Math.max(...series, 0);
    if (min === max) { max += 1; min -= 1; }
    const range = max - min;
    const x = (i) => padL + (series.length === 1 ? pw / 2 : (i / (series.length - 1)) * pw);
    const y = (v) => padT + (1 - (v - min) / range) * ph;

    // grid + zero line
    ctx.strokeStyle = 'rgba(138,155,181,.15)'; ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) { const yy = padT + (g / 4) * ph; ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(w - padR, yy); ctx.stroke(); }
    if (min < 0 && max > 0) { const yz = y(0); ctx.strokeStyle = 'rgba(138,155,181,.45)'; ctx.beginPath(); ctx.moveTo(padL, yz); ctx.lineTo(w - padR, yz); ctx.stroke(); }
    ctx.fillStyle = '#5b6c87'; ctx.font = '10px monospace';
    ctx.fillText(max.toFixed(1), 6, padT + 4); ctx.fillText(min.toFixed(1), 6, padT + ph);

    // area + line
    const color = opts.color || '#2dd4bf';
    ctx.beginPath();
    series.forEach((v, i) => { const px = x(i), py = y(v); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.lineTo(x(series.length - 1), y(min)); ctx.lineTo(x(0), y(min)); ctx.closePath();
    ctx.fillStyle = hexA(color, .12); ctx.fill();
    ctx.beginPath();
    series.forEach((v, i) => { const px = x(i), py = y(v); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    series.forEach((v, i) => { ctx.beginPath(); ctx.fillStyle = color; ctx.arc(x(i), y(v), 2.5, 0, Math.PI * 2); ctx.fill(); });
  }

  function barChart(canvas, items, opts) {
    opts = opts || {};
    const { ctx, w, h } = setupCanvas(canvas, opts.height || 220);
    const padL = 30, padR = 12, padT = 14, padB = 40;
    const pw = w - padL - padR, ph = h - padT - padB;
    if (!items.length) { empty(ctx, w, h); return; }
    const max = Math.max(1, ...items.map((it) => it.value));
    const slot = pw / items.length;
    const bw = Math.min(60, slot * 0.6);
    ctx.font = '11px sans-serif';
    items.forEach((it, i) => {
      const cx = padL + slot * i + slot / 2;
      const bh = (it.value / max) * ph;
      ctx.fillStyle = it.color || '#2dd4bf';
      ctx.fillRect(cx - bw / 2, padT + ph - bh, bw, bh);
      ctx.fillStyle = '#e6edf6'; ctx.textAlign = 'center';
      ctx.fillText(String(it.value), cx, padT + ph - bh - 4);
      ctx.fillStyle = '#8a9bb5';
      ctx.fillText(it.label, cx, h - 22);
      if (it.sub) ctx.fillText(it.sub, cx, h - 8);
    });
    ctx.textAlign = 'left';
  }

  function empty(ctx, w, h) { ctx.fillStyle = '#5b6c87'; ctx.font = '13px sans-serif'; ctx.fillText('Chưa có dữ liệu', w / 2 - 40, h / 2); }
  function hexA(hex, a) { const m = hex.replace('#', ''); return `rgba(${parseInt(m.slice(0, 2), 16)},${parseInt(m.slice(2, 4), 16)},${parseInt(m.slice(4, 6), 16)},${a})`; }

  function streaks(seq) {
    let bestW = 0, bestL = 0, curW = 0, curL = 0;
    seq.forEach((r) => {
      if (r === 'win') { curW++; curL = 0; bestW = Math.max(bestW, curW); }
      else { curL++; curW = 0; bestL = Math.max(bestL, curL); }
    });
    return { bestW, bestL };
  }

  window.Modules.analytics = {
    title: 'Trading Analytics',
    render(container) {
      const raw = PP369.Store.get('journal', []);
      const list = raw.slice().reverse(); // chronological (cũ -> mới)

      container.innerHTML = `
        <div class="module">
          <div class="module-head"><h2>Trading Analytics</h2><p>Phân tích hiệu suất theo thời gian từ Trade Journal.</p></div>
          ${list.length ? '' : '<div class="card" style="margin-bottom:18px;"><div class="journal-empty">Chưa có dữ liệu nhật ký để phân tích. Ghi lệnh trong Trade Journal trước.</div></div>'}
          <div class="perf-grid" id="anStats"></div>
          <div class="grid cols-2">
            <div class="card"><h3>Equity curve (R luỹ kế)</h3><div class="chart-wrap"><canvas class="chart-canvas" id="anEquity"></canvas></div></div>
            <div class="card"><h3>Winrate luỹ kế (%)</h3><div class="chart-wrap"><canvas class="chart-canvas" id="anWin"></canvas></div></div>
            <div class="card"><h3>Số lệnh theo vùng</h3><div class="chart-wrap"><canvas class="chart-canvas" id="anZone"></canvas></div></div>
            <div class="card"><h3>Thắng/Thua theo phiên</h3><div class="chart-wrap"><canvas class="chart-canvas" id="anSession"></canvas></div></div>
          </div>
        </div>`;

      const total = list.length;
      const wins = list.filter((e) => e.result === 'win').length;
      const losses = total - wins;
      const seq = list.map((e) => e.result);
      const { bestW, bestL } = streaks(seq);
      const pf = losses === 0 ? (wins > 0 ? '∞' : '0') : (wins / losses).toFixed(2);

      container.querySelector('#anStats').innerHTML = `
        <div class="perf-card"><div class="pv" style="color:var(--buy)">${total ? Math.round(wins / total * 100) : 0}%</div><div class="pl">Win rate (${wins}/${total})</div></div>
        <div class="perf-card"><div class="pv mono" style="color:var(--accent)">${pf}</div><div class="pl">Hệ số lợi nhuận (Thắng/Thua)</div></div>
        <div class="perf-card"><div class="pv mono" style="color:var(--buy)">${bestW}</div><div class="pl">Chuỗi thắng dài nhất</div></div>
        <div class="perf-card"><div class="pv mono" style="color:var(--sell)">${bestL}</div><div class="pl">Chuỗi thua dài nhất</div></div>`;

      // equity (R): win +1, loss -1
      let acc = 0; const equity = list.map((e) => (acc += e.result === 'win' ? 1 : -1));
      // winrate luỹ kế
      let wc = 0; const winrate = list.map((e, i) => { if (e.result === 'win') wc++; return Math.round(wc / (i + 1) * 100); });

      // theo vùng
      const zoneItems = PP369.ZONES.map((z) => ({ label: z.id, value: list.filter((e) => e.zone === z.id).length, color: z.color }));
      // theo phiên (win/loss)
      const sess = [['asia', 'Á'], ['eu', 'Âu'], ['us', 'Mỹ']];
      const sessionItems = sess.map(([id, name]) => {
        const w = list.filter((e) => e.session === id && e.result === 'win').length;
        const l = list.filter((e) => e.session === id && e.result === 'loss').length;
        return { label: name, value: w + l, sub: `${w}W/${l}L`, color: w >= l ? '#22c55e' : '#ef4444' };
      });

      function drawAll() {
        lineChart(container.querySelector('#anEquity'), equity, { color: '#2dd4bf' });
        lineChart(container.querySelector('#anWin'), winrate, { color: '#3b82f6' });
        barChart(container.querySelector('#anZone'), zoneItems);
        barChart(container.querySelector('#anSession'), sessionItems);
      }
      drawAll();
      window.addEventListener('resize', drawAll);
    }
  };
})();
