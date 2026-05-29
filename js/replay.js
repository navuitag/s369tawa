/*
 * replay.js — Module Replay Training.
 * Phát lại dữ liệu nến giả lập (play/pause/tốc độ), người dùng ra quyết định và được chấm điểm.
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  // Bản nhúng dùng khi mở bằng file:// (fetch JSON bị chặn).
  const FALLBACK = {
    scenarios: [
      { id: 'breach-sell', name: 'Phá biên Sell vùng 19-23', answer: { side: 'buy', enter: true, breached: true },
        candles: [
          { t: 1, o: 19.2, h: 20.1, l: 18.6, c: 19.8 }, { t: 2, o: 19.8, h: 21.0, l: 19.4, c: 20.6 },
          { t: 3, o: 20.6, h: 22.4, l: 20.2, c: 21.9 }, { t: 4, o: 21.9, h: 23.1, l: 21.0, c: 22.3 },
          { t: 5, o: 22.3, h: 24.2, l: 22.0, c: 23.6 }, { t: 6, o: 23.6, h: 26.0, l: 23.4, c: 25.4 },
          { t: 7, o: 25.4, h: 27.2, l: 25.1, c: 26.9 }, { t: 8, o: 26.9, h: 29.0, l: 26.6, c: 28.5 },
          { t: 9, o: 28.5, h: 32.0, l: 28.2, c: 31.4 }, { t: 10, o: 31.4, h: 35.0, l: 31.0, c: 34.6 },
          { t: 11, o: 34.6, h: 38.5, l: 34.2, c: 37.8 }, { t: 12, o: 37.8, h: 42.0, l: 37.5, c: 41.2 },
          { t: 13, o: 41.2, h: 45.0, l: 41.0, c: 44.7 }, { t: 14, o: 44.7, h: 48.0, l: 44.4, c: 47.6 },
          { t: 15, o: 47.6, h: 51.0, l: 47.2, c: 50.3 }, { t: 16, o: 50.3, h: 53.0, l: 49.6, c: 51.8 }
        ] },
      { id: 'safe-buy', name: 'Safe Buy vùng 09-13', answer: { side: 'buy', enter: true, breached: false },
        candles: [
          { t: 1, o: 11.0, h: 11.6, l: 9.2, c: 9.8 }, { t: 2, o: 9.8, h: 10.2, l: 8.4, c: 9.6 },
          { t: 3, o: 9.6, h: 10.8, l: 9.3, c: 10.5 }, { t: 4, o: 10.5, h: 12.0, l: 10.2, c: 11.7 },
          { t: 5, o: 11.7, h: 13.6, l: 11.4, c: 13.2 }, { t: 6, o: 13.2, h: 14.6, l: 12.8, c: 14.1 },
          { t: 7, o: 14.1, h: 15.6, l: 13.8, c: 15.2 }, { t: 8, o: 15.2, h: 16.8, l: 14.9, c: 16.7 },
          { t: 9, o: 16.7, h: 18.2, l: 16.4, c: 17.9 }, { t: 10, o: 17.9, h: 19.5, l: 17.6, c: 19.1 }
        ] },
      { id: 'buy-failed', name: 'Buy Failed thủng 44.4', answer: { side: 'sell', enter: false, breached: true },
        candles: [
          { t: 1, o: 52.0, h: 52.6, l: 51.2, c: 51.6 }, { t: 2, o: 51.6, h: 52.0, l: 50.4, c: 50.7 },
          { t: 3, o: 50.7, h: 51.1, l: 49.2, c: 49.6 }, { t: 4, o: 49.6, h: 50.0, l: 47.8, c: 48.2 },
          { t: 5, o: 48.2, h: 48.6, l: 46.4, c: 46.9 }, { t: 6, o: 46.9, h: 47.2, l: 45.0, c: 45.4 },
          { t: 7, o: 45.4, h: 45.8, l: 44.1, c: 44.3 }, { t: 8, o: 44.3, h: 44.6, l: 42.5, c: 43.0 },
          { t: 9, o: 43.0, h: 43.4, l: 40.8, c: 41.3 }, { t: 10, o: 41.3, h: 41.7, l: 38.6, c: 39.2 }
        ] }
    ]
  };

  let DATA = null;

  async function loadData() {
    if (DATA) return DATA;
    try {
      const res = await fetch('data/sample-data.json');
      if (res.ok) { DATA = await res.json(); return DATA; }
    } catch (e) { /* file:// -> fallback */ }
    DATA = FALLBACK;
    return DATA;
  }

  window.Modules.replay = {
    title: 'Replay Training',
    async render(container) {
      const data = await loadData();
      const speeds = [0.5, 1, 2, 4];

      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>Replay Training</h2>
            <p>Luyện phản xạ: phát lại dữ liệu, dừng tại từng nến và ra quyết định trước khi xem kết quả.</p>
          </div>
          <div class="grid cols-2">
            <div class="card">
              <div class="card-title-row">
                <h3>Kịch bản</h3>
                <select id="rpScenario" style="width:auto;">${data.scenarios.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}</select>
              </div>
              <div class="chart-wrap"><canvas class="chart-canvas" id="rpChart"></canvas></div>
              <div class="replay-controls">
                <button class="btn sm" id="rpPlay">▶ Play</button>
                <button class="btn sm ghost" id="rpPause">⏸ Pause</button>
                <button class="btn sm ghost" id="rpStep">⏭ Nến kế</button>
                <button class="btn sm ghost" id="rpReset">⟲ Reset</button>
                <span class="speed" id="rpSpeed">1x</span>
                <button class="btn sm ghost" id="rpSpeedBtn">Tốc độ</button>
                <span class="replay-progress" id="rpProgress">0 / 0</span>
              </div>
            </div>
            <div class="card">
              <h3>Ra quyết định tại nến hiện tại</h3>
              <p class="muted" style="font-size:13px;">Trước khi tua tiếp, hãy trả lời:</p>
              <div class="decision-panel">
                <button class="btn buy" data-dec="buy">Buy</button>
                <button class="btn sell" data-dec="sell">Sell</button>
                <button class="btn ghost" data-dec="enter">Vào lệnh</button>
                <button class="btn ghost" data-dec="wait">Đứng ngoài</button>
                <button class="btn ghost" data-dec="safe">Đã an toàn</button>
                <button class="btn ghost" data-dec="breached">Đã phá vùng</button>
              </div>
              <div id="rpFeedback" style="margin-top:14px;"></div>
              <div class="divider"></div>
              <h3>Bảng điểm</h3>
              <div class="score-board" id="rpScore">
                <div class="score-cell"><div class="sc-v" id="scZone">-</div><div class="sc-l">Đúng vùng</div></div>
                <div class="score-cell"><div class="sc-v" id="scTiming">-</div><div class="sc-l">Đúng timing</div></div>
                <div class="score-cell"><div class="sc-v" id="scConfirm">-</div><div class="sc-l">Đúng xác nhận</div></div>
                <div class="score-cell"><div class="sc-v" id="scRisk">-</div><div class="sc-l">Đúng quản trị rủi ro</div></div>
              </div>
            </div>
          </div>
        </div>`;

      const chart = container.querySelector('#rpChart');
      let scenario = data.scenarios[0];
      let idx = 1;
      let timer = null;
      let speedI = 1;
      const decision = { side: null, enter: null, safe: null, breached: null };

      const els = {
        progress: container.querySelector('#rpProgress'),
        speed: container.querySelector('#rpSpeed'),
        feedback: container.querySelector('#rpFeedback')
      };

      function visible() { return scenario.candles.slice(0, idx); }
      function draw() {
        CandleChart.draw(chart, visible(), { highlightLast: true, height: 320 });
        els.progress.textContent = `${idx} / ${scenario.candles.length}`;
      }
      function stop() { if (timer) { clearInterval(timer); timer = null; } }
      function step() {
        if (idx < scenario.candles.length) { idx++; draw(); }
        else stop();
      }
      function play() {
        stop();
        const interval = 900 / speeds[speedI];
        timer = setInterval(step, interval);
      }

      container.querySelector('#rpPlay').addEventListener('click', play);
      container.querySelector('#rpPause').addEventListener('click', stop);
      container.querySelector('#rpStep').addEventListener('click', () => { stop(); step(); });
      container.querySelector('#rpReset').addEventListener('click', () => { stop(); idx = 1; els.feedback.innerHTML = ''; draw(); });
      container.querySelector('#rpSpeedBtn').addEventListener('click', () => {
        speedI = (speedI + 1) % speeds.length;
        els.speed.textContent = speeds[speedI] + 'x';
        if (timer) play();
      });
      container.querySelector('#rpScenario').addEventListener('change', (e) => {
        stop();
        scenario = data.scenarios.find((s) => s.id === e.target.value);
        idx = 1; els.feedback.innerHTML = ''; draw();
      });

      container.querySelectorAll('[data-dec]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const d = btn.dataset.dec;
          if (d === 'buy' || d === 'sell') decision.side = d;
          else if (d === 'enter') decision.enter = true;
          else if (d === 'wait') decision.enter = false;
          else if (d === 'safe') decision.safe = true;
          else if (d === 'breached') decision.breached = true;
          score();
        });
      });

      function mark(ok) { return ok ? '<span style="color:var(--buy)">✓</span>' : '<span style="color:var(--sell)">✕</span>'; }

      function score() {
        const ans = scenario.answer;
        const cur = scenario.candles[idx - 1];
        // đúng vùng: có nhận diện vùng ở nến hiện tại
        const zone = PP369.detectZone(cur.c);
        const zoneOk = !!zone;
        // đúng timing: quyết định vào/đứng ngoài khớp đáp án
        const timingOk = decision.enter === ans.enter;
        // đúng xác nhận: chọn đúng side
        const confirmOk = decision.side === ans.side;
        // đúng quản trị RR: nhận diện breached đúng
        const riskOk = (decision.breached === true) === ans.breached;

        container.querySelector('#scZone').innerHTML = zoneOk ? mark(true) + (zone ? ` ${zone}` : '') : mark(false);
        container.querySelector('#scTiming').innerHTML = decision.enter === null ? '-' : mark(timingOk);
        container.querySelector('#scConfirm').innerHTML = decision.side === null ? '-' : mark(confirmOk);
        container.querySelector('#scRisk').innerHTML = decision.breached === null ? '-' : mark(riskOk);

        const total = [timingOk, confirmOk, riskOk, zoneOk].filter(Boolean).length;
        els.feedback.innerHTML = `<div class="verdict-banner ${total >= 3 ? 'safe' : 'invalid'}">Điểm: ${total}/4 — ${total >= 3 ? 'Phản xạ tốt' : 'Cần luyện thêm'}</div>`;
      }

      draw();
    }
  };
})();
