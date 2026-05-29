/*
 * heatmap.js — Module Heatmap vùng giao thoa.
 * Hiển thị vùng phản ứng mạnh và vùng có nhiều wick rejection, tổng hợp từ nhật ký giao dịch.
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  function aggregate(list) {
    const map = {};
    PP369.ZONES.forEach((z) => { map[z.id] = { trades: 0, wins: 0, wick: 0, buy: 0, sell: 0 }; });
    list.forEach((e) => {
      if (!map[e.zone]) return;
      const m = map[e.zone];
      m.trades++;
      if (e.result === 'win') m.wins++;
      if (e.wick === 'yes') m.wick++;
      if (e.side === 'buy') m.buy++; else if (e.side === 'sell') m.sell++;
    });
    return map;
  }

  // value 0..1 -> màu nhiệt (xanh dương lạnh -> cam -> đỏ nóng)
  function heat(v) {
    v = Math.max(0, Math.min(1, v));
    const stops = [
      [15, 23, 42],     // lạnh
      [59, 130, 246],   // xanh dương
      [245, 158, 11],   // cam
      [239, 68, 68]     // đỏ
    ];
    const seg = v * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(seg));
    const f = seg - i;
    const c = stops[i].map((a, k) => Math.round(a + (stops[i + 1][k] - a) * f));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  window.Modules.heatmap = {
    title: 'Heatmap',
    render(container) {
      const list = PP369.Store.get('journal', []);
      const agg = aggregate(list);
      const maxTrades = Math.max(1, ...Object.values(agg).map((m) => m.trades));
      const maxWick = Math.max(1, ...Object.values(agg).map((m) => m.wick));

      container.innerHTML = `
        <div class="module">
          <div class="module-head"><h2>Heatmap vùng giao thoa</h2><p>Vùng phản ứng mạnh và vùng có nhiều wick rejection, tổng hợp từ Trade Journal.</p></div>
          ${list.length ? '' : '<div class="card" style="margin-bottom:18px;"><div class="journal-empty">Chưa có dữ liệu nhật ký — heatmap đang trống. Ghi lệnh trong Trade Journal để tích luỹ dữ liệu phản ứng vùng.</div></div>'}
          <div class="grid cols-2">
            <div class="card">
              <h3>Cường độ phản ứng theo vùng</h3>
              <div id="hmGrid"></div>
              <div class="zone-legend" style="margin-top:14px;">
                <div class="lg"><span class="sw" style="background:${heat(0)}"></span>Thấp</div>
                <div class="lg"><span class="sw" style="background:${heat(0.5)}"></span>Trung bình</div>
                <div class="lg"><span class="sw" style="background:${heat(1)}"></span>Mạnh</div>
              </div>
            </div>
            <div class="card">
              <h3>Bảng chi tiết</h3>
              <table class="tbl">
                <thead><tr><th>Vùng</th><th>Lệnh</th><th>Win</th><th>Wick</th><th>Buy/Sell</th></tr></thead>
                <tbody>
                  ${PP369.ZONES.map((z) => {
                    const m = agg[z.id];
                    return `<tr>
                      <td><span class="pill" style="background:${z.color}22;color:${z.color}">${z.id}</span></td>
                      <td class="mono">${m.trades}</td>
                      <td class="mono">${m.trades ? Math.round(m.wins / m.trades * 100) + '%' : '-'}</td>
                      <td class="mono">${m.wick}</td>
                      <td class="mono">${m.buy}/${m.sell}</td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>`;

      const grid = container.querySelector('#hmGrid');
      grid.innerHTML = `<div style="display:flex;flex-direction:column;gap:10px;">
        ${PP369.ZONES.map((z) => {
          const m = agg[z.id];
          const reaction = m.trades / maxTrades;
          const wickRate = m.wick / maxWick;
          return `<div style="display:flex;align-items:center;gap:10px;">
            <span class="mono" style="min-width:62px;color:${z.color};font-weight:700;">${z.id}</span>
            <div style="flex:1;display:flex;gap:8px;">
              <div title="Phản ứng" style="flex:2;height:40px;border-radius:8px;background:${heat(reaction)};display:grid;place-items:center;font-size:12px;color:#fff;font-weight:600;">Phản ứng ${m.trades}</div>
              <div title="Wick rejection" style="flex:1;height:40px;border-radius:8px;background:${heat(wickRate)};display:grid;place-items:center;font-size:12px;color:#fff;font-weight:600;">Wick ${m.wick}</div>
            </div>
          </div>`;
        }).join('')}
      </div>`;
    }
  };
})();
