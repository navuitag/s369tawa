/*
 * chart-engine.js — Biểu đồ nến kiểu TradingView (pan, zoom, crosshair, overlay PP369).
 * Dùng cho module Luyện tập Chart; không phụ thuộc thư viện ngoài.
 */
(function (global) {
  'use strict';

  function hexA(hex, a) {
    const m = hex.replace('#', '');
    const r = parseInt(m.substring(0, 2), 16);
    const g = parseInt(m.substring(2, 4), 16);
    const b = parseInt(m.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  function fmtTime(ms) {
    const d = new Date(ms);
    return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  function fmtPrice(p) {
    return p >= 1000 ? p.toFixed(2) : p.toFixed(2);
  }

  const PracticeChart = {
    create(canvas, opts) {
      opts = opts || {};
      const padL = 58, padR = 72, padT = 16, padB = 28;
      const state = {
        canvas,
        candles: [],
        viewStart: 0,
        viewCount: opts.defaultBars || 120,
        replayEnd: null,
        hover: -1,
        dragging: false,
        dragX0: 0,
        viewStart0: 0,
        showZones: opts.showZones !== false,
        showMid: opts.showMid !== false,
        onChange: opts.onChange || null
      };

      function visible() {
        const end = state.replayEnd == null ? state.candles.length : Math.min(state.replayEnd, state.candles.length);
        const slice = state.candles.slice(0, end);
        const maxStart = Math.max(0, slice.length - state.viewCount);
        state.viewStart = Math.min(Math.max(0, state.viewStart), maxStart);
        return slice.slice(state.viewStart, state.viewStart + state.viewCount);
      }

      function notify() {
        const vis = visible();
        const idx = state.hover >= 0 ? state.viewStart + state.hover : vis.length - 1;
        const c = state.candles[Math.min(idx, state.candles.length - 1)];
        if (state.onChange && c) state.onChange(c, idx, vis);
      }

      function draw() {
        const dpr = window.devicePixelRatio || 1;
        const cssW = canvas.clientWidth || 800;
        const cssH = opts.height || 420;
        canvas.width = cssW * dpr;
        canvas.height = cssH * dpr;
        canvas.style.height = cssH + 'px';
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cssW, cssH);

        const plotW = cssW - padL - padR;
        const plotH = cssH - padT - padB;
        const vis = visible();

        ctx.fillStyle = '#0a101c';
        ctx.fillRect(0, 0, cssW, cssH);

        if (!vis.length) {
          ctx.fillStyle = '#5b6c87';
          ctx.font = '13px monospace';
          ctx.fillText('Chưa có dữ liệu', padL, cssH / 2);
          return;
        }

        let min = Math.min(...vis.map((c) => c.l));
        let max = Math.max(...vis.map((c) => c.h));
        const padY = (max - min) * 0.06 || 5;
        min -= padY; max += padY;
        const range = max - min || 1;
        const y = (p) => padT + (1 - (p - min) / range) * plotH;
        const n = vis.length;
        const slot = plotW / n;
        const bodyW = Math.max(2, Math.min(14, slot * 0.72));

        // Grid ngang
        ctx.strokeStyle = 'rgba(138,155,181,.12)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          const gy = padT + (plotH * g) / 5;
          ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(cssW - padR, gy); ctx.stroke();
        }

        // Vùng PP369
        if (state.showZones && global.PP369) {
          PP369.zonesInRange(min, max).forEach((z) => {
            const yTop = y(Math.min(z.highAbs, max));
            const yBot = y(Math.max(z.lowAbs, min));
            if (yBot <= yTop) return;
            ctx.fillStyle = hexA(z.color, 0.1);
            ctx.fillRect(padL, yTop, plotW, yBot - yTop);
          });
          PP369.zonesInRange(min, max).forEach((z) => {
            const yB = y(z.breachAbs);
            if (z.breachAbs < min || z.breachAbs > max) return;
            ctx.strokeStyle = 'rgba(255,45,85,.45)';
            ctx.setLineDash([5, 4]);
            ctx.beginPath(); ctx.moveTo(padL, yB); ctx.lineTo(cssW - padR, yB); ctx.stroke();
            ctx.setLineDash([]);
          });
        }

        if (state.showMid && global.PP369) {
          const blocks = new Set();
          vis.forEach((c) => blocks.add(PP369.blockBase(c.c)));
          blocks.forEach((base) => {
            [44.4, 66.6].forEach((off) => {
              const lvl = base + off;
              if (lvl < min || lvl > max) return;
              const yy = y(lvl);
              ctx.strokeStyle = 'rgba(45,212,191,.32)';
              ctx.setLineDash([3, 4]);
              ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(cssW - padR, yy); ctx.stroke();
              ctx.setLineDash([]);
            });
          });
        }

        // Nến
        vis.forEach((c, i) => {
          const cx = padL + slot * i + slot / 2;
          const up = c.c >= c.o;
          const col = up ? '#22c55e' : '#ef4444';
          ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(cx, y(c.h)); ctx.lineTo(cx, y(c.l)); ctx.stroke();
          const yo = y(c.o), yc = y(c.c);
          const top = Math.min(yo, yc);
          const hgt = Math.max(1.5, Math.abs(yc - yo));
          ctx.fillRect(cx - bodyW / 2, top, bodyW, hgt);
        });

        // Crosshair
        if (state.hover >= 0 && state.hover < n) {
          const c = vis[state.hover];
          const cx = padL + slot * state.hover + slot / 2;
          ctx.strokeStyle = 'rgba(230,237,246,.35)';
          ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, padT + plotH); ctx.stroke();
          ctx.setLineDash([]);
          const yc = y(c.c);
          ctx.beginPath(); ctx.moveTo(padL, yc); ctx.lineTo(cssW - padR, yc); ctx.stroke();

          const box = [
            fmtTime(c.t),
            `O ${fmtPrice(c.o)}  H ${fmtPrice(c.h)}`,
            `L ${fmtPrice(c.l)}  C ${fmtPrice(c.c)}`
          ];
          ctx.font = '11px monospace';
          const bw = 148, bh = 52;
          let bx = cx + 12;
          if (bx + bw > cssW - 8) bx = cx - bw - 12;
          ctx.fillStyle = 'rgba(10,16,28,.92)';
          ctx.strokeStyle = 'rgba(45,212,191,.4)';
          ctx.fillRect(bx, padT + 4, bw, bh);
          ctx.strokeRect(bx, padT + 4, bw, bh);
          ctx.fillStyle = '#e6edf6';
          box.forEach((line, li) => ctx.fillText(line, bx + 8, padT + 18 + li * 14));
        }

        // Trục giá (phải)
        ctx.fillStyle = '#8a9bb5';
        ctx.font = '10px monospace';
        for (let g = 0; g <= 5; g++) {
          const p = max - (range * g) / 5;
          const yy = padT + (plotH * g) / 5;
          ctx.fillText(fmtPrice(p), cssW - padR + 4, yy + 3);
        }

        // Trục thời gian
        const step = Math.max(1, Math.floor(n / 6));
        ctx.fillStyle = '#5b6c87';
        for (let i = 0; i < n; i += step) {
          const cx = padL + slot * i + 2;
          ctx.fillText(fmtTime(vis[i].t), cx, cssH - 8);
        }

        // Viền plot
        ctx.strokeStyle = 'rgba(138,155,181,.2)';
        ctx.strokeRect(padL, padT, plotW, plotH);
      }

      function indexFromEvent(e) {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const padL = 58, padR = 72;
        const plotW = rect.width - padL - padR;
        const vis = visible();
        if (!vis.length || x < padL || x > rect.width - padR) return -1;
        const slot = plotW / vis.length;
        return Math.min(vis.length - 1, Math.max(0, Math.floor((x - padL) / slot)));
      }

      canvas.addEventListener('mousemove', (e) => {
        if (state.dragging) {
          const dx = e.clientX - state.dragX0;
          const vis = visible();
          const slot = (canvas.clientWidth - 130) / Math.max(1, vis.length);
          const shift = Math.round(-dx / Math.max(4, slot));
          state.viewStart = Math.max(0, state.viewStart0 + shift);
          draw();
          notify();
          return;
        }
        const hi = indexFromEvent(e);
        if (hi !== state.hover) {
          state.hover = hi;
          draw();
          if (hi >= 0) notify();
        }
      });

      canvas.addEventListener('mouseleave', () => {
        state.hover = -1;
        state.dragging = false;
        draw();
      });

      canvas.addEventListener('mousedown', (e) => {
        state.dragging = true;
        state.dragX0 = e.clientX;
        state.viewStart0 = state.viewStart;
      });
      window.addEventListener('mouseup', () => { state.dragging = false; });

      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY > 0 ? 12 : -12;
        state.viewCount = Math.min(400, Math.max(40, state.viewCount + delta));
        draw();
        notify();
      }, { passive: false });

      const api = {
        setData(candles) {
          state.candles = candles || [];
          state.viewStart = Math.max(0, state.candles.length - state.viewCount);
          state.replayEnd = null;
          state.hover = -1;
          draw();
          notify();
        },
        setViewStart(i) {
          state.viewStart = i;
          draw();
          notify();
        },
        setViewCount(n) {
          state.viewCount = Math.min(400, Math.max(40, n));
          draw();
          notify();
        },
        setReplayEnd(n) {
          state.replayEnd = n == null ? null : n;
          if (state.replayEnd != null) {
            state.viewStart = Math.max(0, state.replayEnd - state.viewCount);
          }
          draw();
          notify();
        },
        goToIndex(globalIdx) {
          state.replayEnd = globalIdx + 1;
          state.viewStart = Math.max(0, globalIdx - Math.floor(state.viewCount * 0.75));
          draw();
          notify();
        },
        zoomIn() { state.viewCount = Math.max(40, state.viewCount - 20); draw(); notify(); },
        zoomOut() { state.viewCount = Math.min(400, state.viewCount + 20); draw(); notify(); },
        panBars(d) {
          state.viewStart = Math.max(0, state.viewStart + d);
          draw();
          notify();
        },
        setOptions(o) {
          if (o.showZones != null) state.showZones = o.showZones;
          if (o.showMid != null) state.showMid = o.showMid;
          draw();
        },
        redraw: draw,
        getState: () => ({ ...state }),
        resize() { draw(); }
      };

      window.addEventListener('resize', () => api.resize());
      return api;
    }
  };

  global.PracticeChart = PracticeChart;
})(window);
