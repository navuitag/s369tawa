/*
 * simulator.js — Module Signal Simulator + bộ vẽ nến canvas dùng chung (CandleChart).
 * Cho phép tạo / kéo giá / test đóng nến và để engine PP369 đánh giá tín hiệu.
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  /* ---------------- CandleChart: vẽ nến + vùng PP369 trên canvas ---------------- */
  const CandleChart = {
    draw(canvas, candles, opts) {
      opts = opts || {};
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth || 600;
      const cssH = opts.height || 360;
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
      canvas.style.height = cssH + 'px';
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const padL = 46, padR = 14, padT = 14, padB = 22;
      const plotW = cssW - padL - padR;
      const plotH = cssH - padT - padB;

      if (!candles || !candles.length) {
        ctx.fillStyle = '#5b6c87';
        ctx.font = '13px monospace';
        ctx.fillText('Chưa có nến', padL, cssH / 2);
        return;
      }

      let min = Math.min(...candles.map((c) => c.l));
      let max = Math.max(...candles.map((c) => c.h));
      // mở rộng để hiển thị biên gần kề
      const pad = (max - min) * 0.18 || 2;
      min -= pad; max += pad;
      const range = max - min || 1;

      const y = (p) => padT + (1 - (p - min) / range) * plotH;
      const n = candles.length;
      const slot = plotW / n;
      const bodyW = Math.max(3, Math.min(26, slot * 0.6));

      // 1) Vùng giao thoa (bands)
      PP369.ZONES.forEach((z) => {
        if (z.high < min || z.low > max) return;
        const yTop = y(Math.min(z.high, max));
        const yBot = y(Math.max(z.low, min));
        ctx.fillStyle = hexA(z.color, 0.12);
        ctx.fillRect(padL, yTop, plotW, yBot - yTop);
        ctx.fillStyle = hexA(z.color, 0.85);
        ctx.font = '10px monospace';
        ctx.fillText(z.id, padL + 4, yTop + 11);
      });

      // 2) Biên kỹ thuật (dashed)
      ctx.font = '10px monospace';
      PP369.TECH_BORDERS.forEach((b) => {
        if (b < min || b > max) return;
        const yy = y(b);
        ctx.strokeStyle = 'rgba(138,155,181,.28)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(cssW - padR, yy); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#5b6c87';
        ctx.fillText(String(b), 6, yy + 3);
      });

      // mức .4 / .6 quan trọng
      [44.4, 46.6, 26.6, 56.6, 16.6].forEach((lvl) => {
        if (lvl < min || lvl > max) return;
        const yy = y(lvl);
        ctx.strokeStyle = 'rgba(45,212,191,.35)';
        ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(cssW - padR, yy); ctx.stroke();
        ctx.setLineDash([]);
      });

      // 3) Nến
      candles.forEach((c, i) => {
        const cx = padL + slot * i + slot / 2;
        const up = c.c >= c.o;
        const col = up ? '#22c55e' : '#ef4444';
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(cx, y(c.h)); ctx.lineTo(cx, y(c.l)); ctx.stroke();
        const yo = y(c.o), yc = y(c.c);
        const top = Math.min(yo, yc);
        const hgt = Math.max(2, Math.abs(yc - yo));
        ctx.fillRect(cx - bodyW / 2, top, bodyW, hgt);
        if (opts.highlightLast && i === n - 1) {
          ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 1.5;
          ctx.strokeRect(cx - bodyW / 2 - 2, top - 2, bodyW + 4, hgt + 4);
        }
      });

      // 4) đường giá đóng hiện tail
      const last = candles[n - 1];
      const yl = y(last.c);
      ctx.strokeStyle = 'rgba(230,237,246,.5)';
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(padL, yl); ctx.lineTo(cssW - padR, yl); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e6edf6';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(last.c.toFixed(2), cssW - padR - 36, yl - 4);
    }
  };
  window.CandleChart = CandleChart;

  function hexA(hex, a) {
    const m = hex.replace('#', '');
    const r = parseInt(m.substring(0, 2), 16);
    const g = parseInt(m.substring(2, 4), 16);
    const b = parseInt(m.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  /* ---------------- Module Signal Simulator ---------------- */
  window.Modules.simulator = {
    title: 'Signal Simulator',
    render(container) {
      let candle = { o: 19.4, h: 26.8, l: 19.0, c: 22.6, t: 1 };
      const history = [
        { o: 18.2, h: 19.6, l: 17.9, c: 19.3, t: 0 },
        candle
      ];

      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>Signal Simulator</h2>
            <p>Tạo nến giả lập, kéo giá đóng nến và để engine PP369 đánh giá tín hiệu Buy/Sell.</p>
          </div>
          <div class="grid cols-2">
            <div class="card">
              <h3>Biểu đồ nến</h3>
              <div class="chart-wrap"><canvas class="chart-canvas" id="simChart"></canvas></div>
              <div class="price-control" style="margin-top:14px;">
                <span class="muted" style="font-size:13px;">Giá đóng (C)</span>
                <input type="range" id="simClose" min="0" max="90" step="0.1" value="${candle.c}" />
                <span class="mono" id="simCloseVal" style="min-width:54px;text-align:right;">${candle.c.toFixed(1)}</span>
              </div>
            </div>
            <div class="card">
              <h3>Thông số nến (test đóng nến)</h3>
              <div class="sim-candle-editor">
                <div><label class="field">Open</label><input class="input mono" id="simO" type="number" step="0.1" value="${candle.o}"/></div>
                <div><label class="field">High</label><input class="input mono" id="simH" type="number" step="0.1" value="${candle.h}"/></div>
                <div><label class="field">Low</label><input class="input mono" id="simL" type="number" step="0.1" value="${candle.l}"/></div>
                <div><label class="field">Close</label><input class="input mono" id="simC" type="number" step="0.1" value="${candle.c}"/></div>
              </div>
              <div class="sim-toolbar">
                <button class="btn buy" id="simBuy">Đánh giá BUY</button>
                <button class="btn sell" id="simSell">Đánh giá SELL</button>
                <label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="checkbox" id="simBreach"/> Đã phá biên trước đó</label>
              </div>
              <div id="simVerdict"></div>
            </div>
          </div>
        </div>`;

      const chart = container.querySelector('#simChart');
      const els = {
        o: container.querySelector('#simO'), h: container.querySelector('#simH'),
        l: container.querySelector('#simL'), c: container.querySelector('#simC'),
        range: container.querySelector('#simClose'), rangeVal: container.querySelector('#simCloseVal'),
        verdict: container.querySelector('#simVerdict')
      };

      function syncFromInputs() {
        candle.o = parseFloat(els.o.value) || 0;
        candle.h = parseFloat(els.h.value) || 0;
        candle.l = parseFloat(els.l.value) || 0;
        candle.c = parseFloat(els.c.value) || 0;
        candle.h = Math.max(candle.h, candle.o, candle.c);
        candle.l = Math.min(candle.l, candle.o, candle.c);
        els.range.value = candle.c;
        els.rangeVal.textContent = candle.c.toFixed(1);
        draw();
      }
      function draw() { CandleChart.draw(chart, history, { highlightLast: true, height: 340 }); }

      ['o', 'h', 'l', 'c'].forEach((k) => els[k].addEventListener('input', syncFromInputs));
      els.range.addEventListener('input', () => {
        candle.c = parseFloat(els.range.value);
        els.c.value = candle.c.toFixed(1);
        els.rangeVal.textContent = candle.c.toFixed(1);
        candle.h = Math.max(candle.h, candle.c);
        candle.l = Math.min(candle.l, candle.c);
        els.h.value = candle.h.toFixed(1); els.l.value = candle.l.toFixed(1);
        draw();
      });

      function evaluate(side) {
        const highDec = PP369.unitDecimal(candle.h);
        const closeDec = PP369.unitDecimal(candle.c);
        const wick = highDec >= 6.6 - 1e-9 && closeDec < 6.6;
        const breachCount = container.querySelector('#simBreach').checked ? 2 : 0;
        const res = PP369.evaluateSignal(candle, side, {
          wickRejection: wick,
          breachSafe: PP369.isValidBuy(candle.c) && wick,
          breachCount,
          context: PP369.detectZone(candle.c) ? 'buy-zone' : ''
        });
        const cls = res.verdict.includes('SAFE') ? 'safe' : (res.verdict.includes('VALID') && !res.verdict.includes('INVALID')) ? 'valid' : 'invalid';
        els.verdict.innerHTML = `
          <div class="verdict-banner ${cls}">${res.verdict}</div>
          <ul class="verdict-msgs">${res.messages.map((m) => `<li>${m}</li>`).join('')}</ul>`;

        const alerts = PP369.evaluateAlerts(candle.c, { breachCount, context: 'buy-zone', wickRejection: wick, breachSafe: PP369.isValidBuy(candle.c) && wick });
        alerts.forEach((a) => window.App.toast(a.label, '', a.level));
      }

      container.querySelector('#simBuy').addEventListener('click', () => evaluate('BUY'));
      container.querySelector('#simSell').addEventListener('click', () => evaluate('SELL'));

      draw();
      window.addEventListener('resize', draw);
    }
  };
})();
