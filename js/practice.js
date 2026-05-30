/*
 * practice.js — Luyện tập biểu đồ kiểu TradingView với dữ liệu XAU ~6 tháng.
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  let RAW = null;

  /** Gộp nến M15 thành khung cao hơn (H1=4, H4=16, D1=96 nến M15). */
  function aggregateBars(candles, n) {
    const out = [];
    for (let i = 0; i < candles.length; i += n) {
      const ch = candles.slice(i, i + n);
      if (!ch.length) continue;
      out.push({
        t: ch[0].t,
        o: ch[0].o,
        h: Math.max(...ch.map((x) => x.h)),
        l: Math.min(...ch.map((x) => x.l)),
        c: ch[ch.length - 1].c
      });
    }
    return out;
  }

  async function loadHistory() {
    if (RAW) return RAW;
    const empty = { meta: { symbol: 'XAUUSD', timeframe: 'M15', count: 0 }, candles: [] };
    try {
      const res = await fetch('data/xau-6m-m15.json');
      if (res.ok) {
        RAW = await res.json();
        return RAW;
      }
    } catch (e) { /* file:// */ }
    try {
      const res = await fetch('data/xau-6m-h1.json');
      if (res.ok) {
        const h1 = await res.json();
        RAW = h1;
        RAW.meta.fallback = 'H1';
        return RAW;
      }
    } catch (e) { /* */ }
    RAW = empty;
    return RAW;
  }

  function countBreaches(candles, upto) {
    let streak = 0;
    let lastBi = -1;
    for (let i = 1; i <= upto && i < candles.length; i++) {
      const r = PP369.relPrice(candles[i].c);
      const z = PP369.getZone(PP369.detectZone(r));
      const bi = z ? PP369.ZONES.findIndex((x) => x.id === z.id) : -1;
      const r0 = PP369.relPrice(candles[i - 1].c);
      const z0 = PP369.getZone(PP369.detectZone(r0));
      const bi0 = z0 ? PP369.ZONES.findIndex((x) => x.id === z0.id) : -1;
      if (z && r > z.breach && bi > bi0) {
        streak += bi - bi0;
        lastBi = bi;
      } else if (z && r < z.breach - 2) {
        streak = 0;
      }
    }
    return streak;
  }

  function renderAnalysis(el, candle, idx, all) {
    const st = PP369.zoneStatusFractal(candle.c, candle.c);
    const breachCount = countBreaches(all, idx);
    const sig = PP369.signalStateFractal(candle, breachCount);
    const d = new Date(candle.t);
    const sess = PP369.currentSession(d);
    const timeR = PP369.timeRiskFlags(d);
    const alerts = PP369.evaluateAlertsFractal(candle.c, {
      breachCount,
      context: st.zoneId ? 'buy-zone' : '',
      wickRejection: sig.wickRejectionAt6,
      breachSafe: !st.state.includes('BREACH')
    });

    const stateColor = {
      'HOLD BUY': 'var(--buy)',
      'SAFE BUY': 'var(--safe)',
      'HOLD SELL': 'var(--sell)',
      BREACH: 'var(--breach)',
      NEUTRAL: 'var(--text-dim)'
    }[st.state] || 'var(--text)';

    el.innerHTML = `
      <div class="pr-meta mono">${new Date(candle.t).toLocaleString('vi-VN')}</div>
      <div class="pr-ohlc mono">
        O <b>${candle.o}</b> · H <b>${candle.h}</b> · L <b>${candle.l}</b> · C <b style="color:var(--accent)">${candle.c}</b>
      </div>
      <div class="divider"></div>
      <div class="kv"><span>Block 100</span><span class="mono">${st.base} → …${st.relClose}</span></div>
      <div class="kv"><span>Vùng</span><span class="mono">${st.zoneId || '—'} ${st.zone ? '(' + st.zone.name + ')' : ''}</span></div>
      <div class="kv"><span>Trạng thái</span><span class="mono" style="color:${stateColor}">${st.state}</span></div>
      <div class="kv"><span>Mốc .4 / .6</span><span class="mono">${st.mid44.toFixed(1)} / ${st.mid66.toFixed(1)}</span></div>
      <div class="kv"><span>Phiên</span><span>${sess.name}</span></div>
      <div class="divider"></div>
      <ul class="pr-checks">
        <li class="${sig.closedAbove4 ? 'ok' : 'no'}">Đóng trên .4</li>
        <li class="${sig.closedBelow6 ? 'ok' : 'no'}">Đóng dưới .6</li>
        <li class="${sig.wickRejectionAt6 ? 'ok' : 'no'}">Wick rejection tại .6</li>
        <li class="${sig.twoZoneBreach ? 'warn' : 'ok'}">Phá 2 vùng liên tiếp</li>
      </ul>
      <div class="alert-stack" style="margin-top:10px;">
        ${alerts.length ? alerts.map((a) =>
          `<div class="alert-item ${a.level}"><span class="alert-dot"></span>${a.label}</div>`
        ).join('') : '<div class="muted" style="font-size:13px;">Không có cảnh báo đặc biệt</div>'}
      </div>
      ${timeR.isWeekend || timeR.isMonthEnd ? '<div class="alert-item warning" style="margin-top:8px"><span class="alert-dot"></span>Rủi ro thời gian (cuối tuần/tháng)</div>' : ''}
    `;
    if (window.App) App.setTicker(candle.c);
  }

  window.Modules.practice = {
    title: 'Luyện tập Chart',
    async render(container) {
      const data = await loadHistory();
      const hasData = data.candles && data.candles.length > 0;

      container.innerHTML = `
        <div class="module practice-module">
          <div class="module-head">
            <h2>Luyện tập Chart</h2>
            <p>Biểu đồ nến kiểu TradingView — dữ liệu XAUUSD <strong>6 tháng gần nhất</strong>
              (${hasData ? data.meta.count + ' nến ' + data.meta.timeframe : 'chưa tải được — cần chạy qua web server'}).
              Kéo chart để cuộn, lăn chuột để zoom, dùng Replay để luyện từng nến.</p>
          </div>
          ${!hasData ? '<div class="card"><p class="muted">Chạy <code>python3 scripts/generate-xau-6m.py</code> rồi mở app qua <code>python3 -m http.server</code>.</p></div>' : ''}
          <div class="practice-layout">
            <div class="practice-main card">
              <div class="practice-toolbar">
                <select id="prTf" class="input" style="width:auto;">
                  <option value="M15" selected>M15 (gốc · 6 tháng)</option>
                  <option value="H1">H1</option>
                  <option value="H4">H4</option>
                  <option value="D1">D1</option>
                </select>
                <button class="btn sm ghost" id="prZoomIn" title="Phóng to">+</button>
                <button class="btn sm ghost" id="prZoomOut" title="Thu nhỏ">−</button>
                <span class="pr-sep"></span>
                <button class="btn sm" id="prPlay">▶ Replay</button>
                <button class="btn sm ghost" id="prPause">⏸</button>
                <button class="btn sm ghost" id="prStep">⏭ +1 nến</button>
                <button class="btn sm ghost" id="prReset">⟲ Đầu</button>
                <button class="btn sm ghost" id="prEnd">⏩ Cuối</button>
                <select id="prSpeed" class="input" style="width:auto;">
                  <option value="400">0.5x</option>
                  <option value="200" selected>1x</option>
                  <option value="100">2x</option>
                  <option value="50">4x</option>
                </select>
                <span class="replay-progress mono" id="prProg">—</span>
                <span class="pr-sep"></span>
                <label class="pr-toggle"><input type="checkbox" id="prZones" checked /> Vùng</label>
                <label class="pr-toggle"><input type="checkbox" id="prMid" checked /> .4/.6</label>
              </div>
              <div class="practice-chart-wrap">
                <canvas class="chart-canvas practice-canvas" id="prChart"></canvas>
              </div>
              <input type="range" id="prSlider" class="pr-slider" min="0" max="${Math.max(0, (data.candles?.length || 1) - 1)}" value="${Math.max(0, (data.candles?.length || 1) - 1)}" />
              <div class="practice-hint muted">Kéo biểu đồ để cuộn lịch sử · Lăn chuột để zoom · Thanh trượt = vị trí replay</div>
            </div>
            <aside class="practice-side card">
              <h3>PP369 — nến hiện tại</h3>
              <div id="prAnalysis"><p class="muted">Di chuột hoặc replay để xem phân tích.</p></div>
              <div class="divider"></div>
              <h3>Ghi chú luyện tập</h3>
              <textarea id="prNote" class="input" rows="4" placeholder="Ghi nhận xét tại nến này…"></textarea>
              <button class="btn sm" id="prSaveNote" style="margin-top:8px;">Lưu ghi chú (local)</button>
            </aside>
          </div>
        </div>`;

      if (!hasData) return;

      let series = data.candles;
      let replayIdx = series.length - 1;
      let timer = null;
      let chart = null;

      const tfSel = container.querySelector('#prTf');
      const canvas = container.querySelector('#prChart');
      const slider = container.querySelector('#prSlider');
      const prog = container.querySelector('#prProg');
      const analysis = container.querySelector('#prAnalysis');

      const m15Base = data.meta.timeframe === 'M15'
        ? data.candles
        : null;

      function applyTf() {
        const tf = tfSel.value;
        if (m15Base) {
          if (tf === 'M15') series = m15Base;
          else if (tf === 'H1') series = aggregateBars(m15Base, 4);
          else if (tf === 'H4') series = aggregateBars(m15Base, 16);
          else series = aggregateBars(m15Base, 96);
        } else {
          series = data.candles;
          if (tf === 'H4') series = aggregateBars(data.candles, 4);
          else if (tf === 'D1') series = aggregateBars(data.candles, 24);
        }
        replayIdx = series.length - 1;
        slider.max = String(Math.max(0, series.length - 1));
        slider.value = String(replayIdx);
        if (chart) {
          chart.setData(series);
          chart.setReplayEnd(replayIdx + 1);
        }
        updateProg();
      }

      function updateProg() {
        const d = new Date(series[replayIdx]?.t || 0);
        prog.textContent = `${replayIdx + 1} / ${series.length} · ${d.toLocaleDateString('vi-VN')}`;
        slider.value = String(replayIdx);
      }

      chart = PracticeChart.create(canvas, {
        height: 460,
        defaultBars: 120,
        onChange(c, idx) {
          renderAnalysis(analysis, c, idx, series);
        }
      });

      chart.setData(series);
      chart.setReplayEnd(replayIdx + 1);
      renderAnalysis(analysis, series[replayIdx], replayIdx, series);
      updateProg();

      tfSel.addEventListener('change', () => {
        stopPlay();
        applyTf();
      });

      container.querySelector('#prZoomIn').onclick = () => chart.zoomIn();
      container.querySelector('#prZoomOut').onclick = () => chart.zoomOut();

      function stopPlay() {
        if (timer) { clearInterval(timer); timer = null; }
      }

      function play() {
        stopPlay();
        const ms = parseInt(container.querySelector('#prSpeed').value, 10);
        timer = setInterval(() => {
          if (replayIdx >= series.length - 1) { stopPlay(); return; }
          replayIdx++;
          chart.goToIndex(replayIdx);
          updateProg();
        }, ms);
      }

      container.querySelector('#prPlay').onclick = play;
      container.querySelector('#prPause').onclick = stopPlay;
      container.querySelector('#prStep').onclick = () => {
        if (replayIdx < series.length - 1) {
          replayIdx++;
          chart.goToIndex(replayIdx);
          updateProg();
        }
      };
      container.querySelector('#prReset').onclick = () => {
        stopPlay();
        replayIdx = 0;
        chart.goToIndex(0);
        updateProg();
      };
      container.querySelector('#prEnd').onclick = () => {
        stopPlay();
        replayIdx = series.length - 1;
        chart.setReplayEnd(null);
        chart.goToIndex(replayIdx);
        updateProg();
      };

      slider.addEventListener('input', () => {
        stopPlay();
        replayIdx = parseInt(slider.value, 10);
        chart.goToIndex(replayIdx);
        updateProg();
      });

      container.querySelector('#prZones').addEventListener('change', (e) => {
        chart.setOptions({ showZones: e.target.checked });
      });
      container.querySelector('#prMid').addEventListener('change', (e) => {
        chart.setOptions({ showMid: e.target.checked });
      });

      const noteKey = 'pp369:practice-notes';
      const noteEl = container.querySelector('#prNote');
      container.querySelector('#prSaveNote').onclick = () => {
        const notes = PP369.Store.get(noteKey, {});
        notes[series[replayIdx]?.t] = noteEl.value;
        PP369.Store.set(noteKey, notes);
        if (window.App) App.toast('Đã lưu', 'Ghi chú luyện tập', 'safe');
      };

      chart.getState().showZones = true;
    }
  };
})();
