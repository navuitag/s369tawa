/*
 * autodetect.js — Module Auto Detection.
 * Dán chuỗi giá (close hoặc OHLC), engine PP369 tự dò vùng, ngưỡng .4/.6, breach và cảnh báo.
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  // Phân tích văn bản thô thành mảng nến. Mỗi dòng: "c" hoặc "o h l c".
  function parseSeries(text) {
    const rows = [];
    text.split(/\r?\n/).forEach((line) => {
      const nums = line.split(/[,\s;]+/).map((x) => parseFloat(x)).filter((x) => !isNaN(x));
      if (!nums.length) return;
      if (nums.length >= 4) {
        rows.push({ o: nums[0], h: nums[1], l: nums[2], c: nums[3] });
      } else {
        const c = nums[nums.length - 1];
        const prev = rows.length ? rows[rows.length - 1].c : c;
        rows.push({ o: prev, h: Math.max(prev, c) + 0.2, l: Math.min(prev, c) - 0.2, c });
      }
    });
    return rows.map((r, i) => ({ ...r, t: i + 1 }));
  }

  function detectAll(candles) {
    const breachedZones = new Set();
    const out = [];
    candles.forEach((cd) => {
      const zoneId = PP369.detectZone(cd.c);
      const zone = PP369.getZone(zoneId);
      const dec = PP369.unitDecimal(cd.c);
      // breach: đóng trên ngưỡng breach của bất kỳ vùng nào (tính luỹ kế)
      PP369.ZONES.forEach((z) => { if (cd.c > z.breach) breachedZones.add(z.id); });
      const breachCount = breachedZones.size;
      const st = PP369.zoneStatus(cd.c, cd.c);
      const alerts = PP369.evaluateAlerts(cd.c, { breachCount, context: zoneId ? 'buy-zone' : '' });
      out.push({ cd, zoneId, dec: +dec.toFixed(2), state: st.state, nearest: st.nearest, breachCount, alerts });
    });
    return out;
  }

  window.Modules.autodetect = {
    title: 'Auto Detection',
    render(container) {
      const sample = '19.2 20.1 18.6 19.8\n23.6 26.0 23.4 25.4\n26.9 29.0 26.6 28.5\n34.6 38.5 34.2 37.8\n44.7 48.0 44.4 47.6\n50.3 53.0 49.6 51.8\n55.0 57.4 54.6 57.1';

      container.innerHTML = `
        <div class="module">
          <div class="module-head"><h2>Auto Detection</h2><p>Dán chuỗi giá để engine PP369 tự dò vùng, ngưỡng .4/.6, breach và sinh cảnh báo cho từng nến.</p></div>
          <div class="grid cols-2">
            <div class="card">
              <h3>Dữ liệu đầu vào</h3>
              <p class="muted" style="font-size:12px;margin-top:0;">Mỗi dòng 1 nến: <code>close</code> hoặc <code>open high low close</code> (cách nhau bởi dấu cách/phẩy).</p>
              <textarea id="adInput" rows="9" class="input mono" placeholder="vd:\n22.4\n26.9\n34.6 38.5 34.2 37.8">${sample}</textarea>
              <div class="sim-toolbar" style="margin-top:12px;">
                <button class="btn primary" id="adRun">Phân tích</button>
                <button class="btn ghost sm" id="adSample">Nạp mẫu</button>
                <button class="btn ghost sm" id="adClear">Xoá</button>
              </div>
            </div>
            <div class="card">
              <h3>Biểu đồ nhận diện</h3>
              <div class="chart-wrap"><canvas class="chart-canvas" id="adChart"></canvas></div>
              <div id="adSummary" style="margin-top:12px;"></div>
            </div>
          </div>
          <div class="card" style="margin-top:18px;">
            <h3>Chi tiết từng nến</h3>
            <div id="adTable"><div class="journal-empty">Chưa phân tích. Nhấn "Phân tích".</div></div>
          </div>
        </div>`;

      const input = container.querySelector('#adInput');
      const chart = container.querySelector('#adChart');

      function run() {
        const candles = parseSeries(input.value);
        if (!candles.length) { window.App.toast('Không có dữ liệu', 'Hãy nhập ít nhất 1 dòng giá.', 'warning'); return; }
        const res = detectAll(candles);
        CandleChart.draw(chart, candles, { height: 300, highlightLast: true });

        const reversal = res[res.length - 1].breachCount >= 2;
        const totalAlerts = res.reduce((a, r) => a + r.alerts.length, 0);
        const zonesHit = new Set(res.map((r) => r.zoneId).filter(Boolean));
        container.querySelector('#adSummary').innerHTML = `
          <div class="grid cols-3" style="gap:10px;">
            <div class="perf-card"><div class="pv mono">${candles.length}</div><div class="pl">Nến</div></div>
            <div class="perf-card"><div class="pv mono" style="color:var(--breach)">${res[res.length - 1].breachCount}</div><div class="pl">Vùng đã phá</div></div>
            <div class="perf-card"><div class="pv mono" style="color:${reversal ? 'var(--breach)' : 'var(--buy)'}">${reversal ? 'CÓ' : 'KHÔNG'}</div><div class="pl">Trend reversal</div></div>
          </div>
          <p class="muted" style="font-size:12px;margin:10px 0 0;">Vùng chạm: ${zonesHit.size ? [...zonesHit].join(', ') : '—'} · Tổng cảnh báo: ${totalAlerts}</p>`;

        container.querySelector('#adTable').innerHTML = `
          <table class="tbl">
            <thead><tr><th>#</th><th>Close</th><th>Vùng</th><th>.x</th><th>Biên</th><th>Trạng thái</th><th>Cảnh báo</th></tr></thead>
            <tbody>
              ${res.map((r, i) => `<tr>
                <td class="mono">${i + 1}</td>
                <td class="mono">${r.cd.c.toFixed(1)}</td>
                <td>${r.zoneId ? `<span class="pill" style="background:${PP369.getZone(r.zoneId).color}22;color:${PP369.getZone(r.zoneId).color}">${r.zoneId}</span>` : '<span class="muted">—</span>'}</td>
                <td class="mono">${r.dec}</td>
                <td class="mono">${r.nearest}</td>
                <td>${stateBadge(r.state)}</td>
                <td>${r.alerts.length ? r.alerts.map((a) => `<span class="pill ${alertPill(a.level)}">${a.label}</span>`).join(' ') : '<span class="muted">-</span>'}</td>
              </tr>`).join('')}
            </tbody>
          </table>`;

        // đọc cảnh báo cuối nếu bật voice
        const lastAlerts = res[res.length - 1].alerts;
        if (lastAlerts.length && window.VoiceAlert) window.VoiceAlert.announce(lastAlerts[0].code, lastAlerts[0].label);
      }

      container.querySelector('#adRun').addEventListener('click', run);
      container.querySelector('#adSample').addEventListener('click', () => { input.value = sample; run(); });
      container.querySelector('#adClear').addEventListener('click', () => { input.value = ''; container.querySelector('#adTable').innerHTML = '<div class="journal-empty">Chưa phân tích.</div>'; CandleChart.draw(chart, [], { height: 300 }); container.querySelector('#adSummary').innerHTML = ''; });

      run();
      window.addEventListener('resize', () => CandleChart.draw(chart, parseSeries(input.value), { height: 300, highlightLast: true }));
    }
  };

  function stateBadge(state) {
    let bg = '#182236', fg = '#8a9bb5';
    if (state.indexOf('BUY') >= 0) { bg = 'rgba(34,197,94,.16)'; fg = '#22c55e'; }
    else if (state.indexOf('SELL') >= 0) { bg = 'rgba(239,68,68,.16)'; fg = '#ef4444'; }
    else if (state === 'BREACH') { bg = 'rgba(255,45,85,.18)'; fg = '#ff2d55'; }
    return `<span class="pill" style="background:${bg};color:${fg}">${state}</span>`;
  }
  function alertPill(level) {
    return level === 'safe' ? 'safe' : level === 'warning' ? 'warn' : 'breach';
  }
})();
