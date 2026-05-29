/*
 * app.js — Router + helper dùng chung + module Dashboard / Learning / Zone Visualizer.
 */
(function () {
  'use strict';

  const content = document.getElementById('content');
  const navHost = document.getElementById('nav');
  const topbarTitle = document.getElementById('topbarTitle');
  const toastWrap = document.getElementById('toastWrap');
  const riskBadge = document.getElementById('riskBadge');
  const tickerValue = document.getElementById('tickerValue');

  /* --------- Shared helpers --------- */
  const App = {
    current: null,
    go(name) {
      const mod = window.Modules[name];
      if (!mod) return;
      this.current = name;
      navHost.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.module === name));
      topbarTitle.textContent = mod.title;
      document.body.classList.remove('nav-open');
      const res = mod.render(content);
      if (res && typeof res.then === 'function') { /* async render */ }
      this.refreshRiskBadge();
    },
    toast(title, msg, level) {
      const t = document.createElement('div');
      t.className = 'toast ' + (level || '');
      t.innerHTML = `<b>${title}</b>${msg ? `<span>${msg}</span>` : ''}`;
      toastWrap.appendChild(t);
      setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3800);
      if (window.VoiceAlert) window.VoiceAlert.announceByLabel(title);
    },
    refreshRiskBadge() {
      const e = window.RiskControl.evaluate();
      riskBadge.className = 'risk-badge ' + (e.level === 'locked' ? 'locked' : e.level === 'warning' ? 'warning' : '');
      riskBadge.textContent = e.locked ? 'LOCKED' : e.level === 'warning' ? 'WARNING' : 'SAFE';
    },
    setTicker(price) { tickerValue.textContent = price.toFixed(2); }
  };
  window.App = App;

  /* --------- Module: Dashboard --------- */
  window.Modules = window.Modules || {};
  window.Modules.dashboard = {
    title: 'Dashboard',
    render(container) {
      let price = PP369.Store.get('price', 22.6);
      let lastAlertKey = '';

      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>Dashboard</h2>
            <p>Tổng quan trạng thái phương pháp PP369 cho phiên giao dịch hiện tại.</p>
          </div>
          <div class="card" style="margin-bottom:18px;">
            <div class="price-control">
              <span class="muted" style="font-size:13px;min-width:80px;">Giá hiện tại</span>
              <input type="range" id="dPrice" min="0" max="90" step="0.1" value="${price}" />
              <span class="mono" id="dPriceVal" style="min-width:64px;text-align:right;font-size:18px;color:var(--accent)">${price.toFixed(1)}</span>
            </div>
          </div>
          <div class="grid cols-3">
            <div class="card"><h3>Market Status</h3><div id="dMarket"></div></div>
            <div class="card"><h3>Current Zone</h3><div id="dZone"></div></div>
            <div class="card"><h3>Signal State</h3><div id="dSignal"></div></div>
          </div>
          <div class="card" style="margin-top:18px;"><h3>Cảnh báo hệ thống</h3><div class="alert-stack" id="dAlerts"></div></div>
        </div>`;

      const dMarket = container.querySelector('#dMarket');
      const dZone = container.querySelector('#dZone');
      const dSignal = container.querySelector('#dSignal');
      const dAlerts = container.querySelector('#dAlerts');
      const range = container.querySelector('#dPrice');
      const priceVal = container.querySelector('#dPriceVal');

      function renderMarket() {
        const sess = PP369.currentSession();
        const flags = PP369.timeRiskFlags();
        const chip = (id, name, time) => `<div class="session-chip ${sess.id === id ? 'active' : ''}"><div class="s-name">${name}</div><div class="s-time">${time}</div></div>`;
        dMarket.innerHTML = `
          <div class="session-row">
            ${chip('asia', 'Á', '06–14h')}
            ${chip('eu', 'Âu', '14–19h')}
            ${chip('us', 'Mỹ', '19–06h')}
          </div>
          <div class="session-note">${sess.note}</div>
          <div class="flag-row">
            <div class="flag ${flags.isWeekend ? 'on' : 'off'}">${flags.isWeekend ? '⚠ ' : ''}Cuối tuần</div>
            <div class="flag ${flags.isMonthEnd ? 'on' : 'off'}">${flags.isMonthEnd ? '⚠ ' : ''}Cuối tháng</div>
          </div>`;
      }

      function renderZone() {
        const st = PP369.zoneStatus(price, price);
        const color = st.zone ? st.zone.color : '#5b6c87';
        const sc = stateColor(st.state);
        dZone.innerHTML = `
          <div class="zone-display">
            <div class="zone-price" style="color:${color}">${price.toFixed(1)}</div>
            <div class="zone-badge" style="background:${hexA(color, .16)};color:${color}">${st.zoneId || 'Ngoài vùng gốc'}</div>
            <div class="zone-meta">
              <div><div class="k">Biên gần nhất</div><div class="v">${st.nearest}</div></div>
              <div><div class="k">Trạng thái</div><div class="v"><span class="state-badge" style="font-size:13px;background:${sc.bg};color:${sc.fg}">${st.state}</span></div></div>
            </div>
          </div>`;
      }

      function renderSignal() {
        const candle = { o: price - 0.4, h: price + 0.5, l: price - 0.6, c: price };
        const breachCount = window.RiskControl.get().breachCount;
        const sig = PP369.signalState(candle, breachCount);
        const row = (q, val) => `<div class="signal-item"><span class="q">${q}</span><span class="a ${val ? 'yes' : 'no'}">${val ? 'CÓ' : 'KHÔNG'}</span></div>`;
        dSignal.innerHTML = `<div class="signal-list">
          ${row('Đóng trên .4 ?', sig.closedAbove4)}
          ${row('Đóng dưới .6 ?', sig.closedBelow6)}
          ${row('Wick rejection tại .6 ?', sig.wickRejectionAt6)}
          ${row('Đã phá 2 vùng liên tiếp ?', sig.twoZoneBreach)}
        </div>`;
      }

      function renderAlerts() {
        const r = window.RiskControl.get();
        const alerts = PP369.evaluateAlerts(price, {
          breachCount: r.breachCount,
          context: PP369.detectZone(price) ? 'buy-zone' : '',
          lostDailyProfit: r.dailyProfit > 0 && r.currentPnl <= 0
        });
        if (!alerts.length) { dAlerts.innerHTML = `<div class="alert-empty">Không có cảnh báo. Thị trường trong ngưỡng kiểm soát.</div>`; lastAlertKey = ''; return; }
        dAlerts.innerHTML = alerts.map((a) => `<div class="alert-line ${a.level}">● ${a.label}</div>`).join('');
        const key = alerts.map((a) => a.code).join('|');
        if (key !== lastAlertKey) {
          lastAlertKey = key;
          if (window.VoiceAlert) window.VoiceAlert.announce(alerts[0].code, alerts[0].label);
        }
      }

      function update() {
        priceVal.textContent = price.toFixed(1);
        App.setTicker(price);
        PP369.Store.set('price', price);
        renderZone(); renderSignal(); renderAlerts();
      }

      range.addEventListener('input', () => { price = parseFloat(range.value); update(); });
      renderMarket();
      update();
    }
  };

  /* --------- Module: Learning Mode --------- */
  const FLASHCARDS = [
    { q: 'Các vùng giao thoa chính của PP369?', a: '09-13, 19-23, 49-53, 79-83' },
    { q: 'Biên kỹ thuật cần thuộc?', a: '06 · 16 · 26 · 46 · 56 · 76 · 86' },
    { q: 'Quy tắc .4 dùng để làm gì?', a: 'Buy hợp lệ khi đóng nến TRÊN mức .4 (vd 34.4) — giữ chân vùng giá.' },
    { q: 'Quy tắc .6 dùng để làm gì?', a: 'Sell hợp lệ khi đóng nến DƯỚI mức .6. Đóng trên X6.6 → biên trên bị phá.' },
    { q: 'Vùng gốc ưu tiên Buy có đuôi nào?', a: '3x, 6x, 9x' },
    { q: 'Khi nào ngừng mọi kế hoạch Sell?', a: 'Khi giá vượt qua 56 (đóng trên 56.6) → NO MORE SELL.' },
    { q: 'Quy tắc phá 2 vùng liên tiếp?', a: 'Phá liên tiếp 2 biên (vd 26.6 rồi 46.6) → đổi tư duy hoàn toàn, cấm cản tàu (TREND REVERSAL).' },
    { q: 'Vùng 19-23 phá biên khi nào?', a: 'Khi đóng nến trên 26.6.' },
    { q: 'Xác nhận bậc thang vùng 09-13?', a: 'Rút râu tại 13.6, 14.6, 15.6; đóng liên tục trên 16.6 → xu hướng tăng.' }
  ];

  const QUIZ = [
    { q: 'Sell vùng 19-23 thì mức phá biên là bao nhiêu?', opts: ['16.6', '26.6', '46.6', '56.6'], correct: 1 },
    { q: 'Buy vùng 09-13 thì điều kiện an toàn là gì?', opts: ['Đóng dưới 09', 'Đóng liên tục trên 16.6 + rút râu tại .6 phụ', 'Vượt 56.6', 'Phá 2 vùng'], correct: 1 },
    { q: 'Nếu giá đóng dưới 44.4 thì điều gì xảy ra?', opts: ['SAFE BUY', 'BUY FAILED — biên 46 bị đánh bại', 'NO MORE SELL', 'Không gì cả'], correct: 1 },
    { q: 'Khi nào phải dừng toàn bộ chiến lược Sell?', opts: ['Vượt 26.6', 'Vượt 46.6', 'Vượt 56.6', 'Vượt 16.6'], correct: 2 },
    { q: 'Điều kiện vào lệnh Buy vùng 3x?', opts: ['Đóng trên 34.4', 'Đóng dưới 33', 'Đóng tại 34.3', 'Bất kỳ giá nào'], correct: 0 }
  ];

  const MEMORY = [
    { zone: '09-13', a: '06', b: '16' },
    { zone: '19-23', a: '16', b: '26' },
    { zone: '49-53', a: '46', b: '56' },
    { zone: '79-83', a: '76', b: '86' }
  ];

  window.Modules.learning = {
    title: 'Learning Mode',
    render(container) {
      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>Learning Mode</h2>
            <p>Ghi nhớ kiến thức cốt lõi PP369 qua Flashcards, Quiz và Memory Training.</p>
          </div>
          <div class="sim-toolbar" id="learnTabs">
            <button class="btn sm primary" data-tab="flash">Flashcards</button>
            <button class="btn sm ghost" data-tab="quiz">Quiz</button>
            <button class="btn sm ghost" data-tab="memory">Memory Training</button>
          </div>
          <div id="learnBody"></div>
        </div>`;

      const body = container.querySelector('#learnBody');
      const tabs = container.querySelector('#learnTabs');
      tabs.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
        tabs.querySelectorAll('button').forEach((x) => x.classList.toggle('primary', x === b));
        tabs.querySelectorAll('button').forEach((x) => x.classList.toggle('ghost', x !== b));
        render(b.dataset.tab);
      }));

      function render(tab) {
        if (tab === 'quiz') return renderQuiz();
        if (tab === 'memory') return renderMemory();
        return renderFlash();
      }

      function renderFlash() {
        let i = 0;
        body.innerHTML = `
          <div class="grid" style="grid-template-columns:1fr;max-width:560px;margin:0 auto;">
            <div class="flashcard" id="fcard">
              <div class="flashcard-inner">
                <div class="flashcard-face front"><div class="fc-label">CÂU HỎI · nhấn để lật</div><div class="fc-q" id="fcQ"></div></div>
                <div class="flashcard-face back"><div class="fc-label">ĐÁP ÁN</div><div class="fc-a" id="fcA"></div></div>
              </div>
            </div>
            <div class="fc-nav">
              <button class="btn ghost sm" id="fcPrev">← Trước</button>
              <span class="fc-progress" id="fcProg"></span>
              <button class="btn ghost sm" id="fcNext">Sau →</button>
            </div>
          </div>`;
        const card = body.querySelector('#fcard');
        const draw = () => {
          card.classList.remove('flipped');
          body.querySelector('#fcQ').textContent = FLASHCARDS[i].q;
          body.querySelector('#fcA').textContent = FLASHCARDS[i].a;
          body.querySelector('#fcProg').textContent = `${i + 1} / ${FLASHCARDS.length}`;
        };
        card.addEventListener('click', () => card.classList.toggle('flipped'));
        body.querySelector('#fcPrev').addEventListener('click', () => { i = (i - 1 + FLASHCARDS.length) % FLASHCARDS.length; draw(); });
        body.querySelector('#fcNext').addEventListener('click', () => { i = (i + 1) % FLASHCARDS.length; draw(); });
        draw();
      }

      function renderQuiz() {
        let i = 0, score = 0, answered = false;
        body.innerHTML = `<div class="card" style="max-width:620px;margin:0 auto;">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
            <span class="muted" id="qProg"></span><span class="quiz-score" id="qScore"></span>
          </div>
          <div class="quiz-q" id="qQ"></div>
          <div class="quiz-opts" id="qOpts"></div>
          <button class="btn primary" id="qNext" style="margin-top:16px;display:none;">Câu tiếp →</button>
        </div>`;
        const qQ = body.querySelector('#qQ'), qOpts = body.querySelector('#qOpts');
        const qNext = body.querySelector('#qNext');
        const draw = () => {
          answered = false;
          const item = QUIZ[i];
          body.querySelector('#qProg').textContent = `Câu ${i + 1} / ${QUIZ.length}`;
          body.querySelector('#qScore').textContent = `Điểm: ${score}`;
          qQ.textContent = item.q;
          qOpts.innerHTML = item.opts.map((o, k) => `<button class="quiz-opt" data-k="${k}">${o}</button>`).join('');
          qNext.style.display = 'none';
          qOpts.querySelectorAll('.quiz-opt').forEach((btn) => btn.addEventListener('click', () => {
            if (answered) return; answered = true;
            const k = +btn.dataset.k;
            qOpts.querySelectorAll('.quiz-opt').forEach((b) => { b.disabled = true; });
            if (k === item.correct) { btn.classList.add('correct'); score++; }
            else { btn.classList.add('wrong'); qOpts.querySelector(`[data-k="${item.correct}"]`).classList.add('correct'); }
            body.querySelector('#qScore').textContent = `Điểm: ${score}`;
            qNext.style.display = 'inline-flex';
          }));
        };
        qNext.addEventListener('click', () => {
          if (i < QUIZ.length - 1) { i++; draw(); }
          else { body.innerHTML = `<div class="card center" style="max-width:620px;margin:0 auto;"><h2>Hoàn thành!</h2><div class="stat-value" style="color:var(--accent)">${score} / ${QUIZ.length}</div><p class="muted">Tỷ lệ đúng ${Math.round(score / QUIZ.length * 100)}%</p><button class="btn primary" id="qRetry">Làm lại</button></div>`; body.querySelector('#qRetry').addEventListener('click', renderQuiz); }
        });
        draw();
      }

      function renderMemory() {
        body.innerHTML = `<div class="card" style="max-width:720px;margin:0 auto;">
          <p class="muted" style="font-size:13px;">Nhập 2 biên kỹ thuật (dưới / trên) tương ứng mỗi vùng giao thoa.</p>
          <div class="memory-grid" id="memGrid">
            ${MEMORY.map((m, i) => `
              <div class="memory-row">
                <span class="mz" style="color:${PP369.getZone(m.zone).color}">${m.zone}</span>
                <input class="input mono" data-i="${i}" data-f="a" placeholder="biên dưới"/>
                <input class="input mono" data-i="${i}" data-f="b" placeholder="biên trên"/>
                <span class="res" data-res="${i}"></span>
              </div>`).join('')}
          </div>
          <button class="btn primary" id="memCheck" style="margin-top:16px;">Kiểm tra</button>
          <span class="muted" id="memScore" style="margin-left:12px;"></span>
        </div>`;
        body.querySelector('#memCheck').addEventListener('click', () => {
          let ok = 0;
          MEMORY.forEach((m, i) => {
            const a = body.querySelector(`[data-i="${i}"][data-f="a"]`).value.trim();
            const b = body.querySelector(`[data-i="${i}"][data-f="b"]`).value.trim();
            const good = a === m.a && b === m.b;
            body.querySelector(`[data-res="${i}"]`).innerHTML = good ? '<span style="color:var(--buy)">✓</span>' : '<span style="color:var(--sell)">✕</span>';
            if (good) ok++;
          });
          body.querySelector('#memScore').textContent = `Đúng ${ok}/${MEMORY.length}`;
        });
      }

      render('flash');
    }
  };

  /* --------- Module: Zone Visualizer --------- */
  window.Modules.visualizer = {
    title: 'Zone Visualizer',
    render(container) {
      let price = PP369.Store.get('price', 22.6);
      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>Zone Visualizer</h2>
            <p>Trực quan hoá các vùng giao thoa, biên kỹ thuật và trạng thái giá theo .4/.6.</p>
          </div>
          <div class="grid cols-2">
            <div class="card">
              <h3>Bản đồ vùng giá</h3>
              <div class="chart-wrap"><canvas class="chart-canvas" id="vizChart"></canvas></div>
              <div class="price-control" style="margin-top:14px;">
                <span class="muted" style="font-size:13px;min-width:70px;">Giá</span>
                <input type="range" id="vizPrice" min="0" max="90" step="0.1" value="${price}"/>
                <span class="mono" id="vizPriceVal" style="min-width:54px;text-align:right;">${price.toFixed(1)}</span>
              </div>
              <div class="zone-legend">
                ${PP369.ZONES.map((z) => `<div class="lg"><span class="sw" style="background:${z.color}"></span>${z.id} (${z.name})</div>`).join('')}
              </div>
            </div>
            <div>
              <div class="card">
                <h3>Trạng thái highlight</h3>
                <div id="vizStatus"></div>
              </div>
              <div class="card" style="margin-top:18px;">
                <h3>Biên kỹ thuật</h3>
                <div class="border-list">${PP369.TECH_BORDERS.map((b) => `<span class="border-chip">${b}</span>`).join('')}</div>
              </div>
              <div class="card" style="margin-top:18px;">
                <h3>Bậc thang tịnh tiến</h3>
                <div class="ladder">
                  ${[2, 3, 4, 5].map((n, i) => `<div class="ladder-step"><div class="ladder-bar" style="height:${30 + i * 28}px"></div><div class="ladder-label">${n}x</div></div>`).join('')}
                </div>
                <p class="muted" style="font-size:12px;margin:10px 0 0;">2x → 3x → 4x → 5x: dòng tịnh tiến qua các đơn vị khi giữ vững mức .4.</p>
              </div>
            </div>
          </div>
        </div>`;

      const chart = container.querySelector('#vizChart');
      const range = container.querySelector('#vizPrice');
      const priceVal = container.querySelector('#vizPriceVal');
      const statusHost = container.querySelector('#vizStatus');

      function fakeCandle(p) { return { o: p - 0.3, h: p + 0.4, l: p - 0.4, c: p, t: 1 }; }

      function draw() {
        // hiển thị 1 cây nến đại diện giá hiện tại trên nền vùng
        CandleChart.draw(chart, [fakeCandle(price)], { height: 360, highlightLast: true });
      }
      function renderStatus() {
        const dec = PP369.unitDecimal(price);
        const st = PP369.zoneStatus(price, price);
        let line, color;
        if (st.zone && price > st.zone.breach) { line = 'Giá đóng trên .6 → CẢNH BÁO PHÁ VÙNG'; color = 'var(--breach)'; }
        else if (dec > 4.4) { line = 'Giá đóng trên .4 → XANH (giữ chân Buy)'; color = 'var(--buy)'; }
        else { line = 'Giá đóng dưới .4 → ĐỎ (mất hiệu lực giữ chân)'; color = 'var(--sell)'; }
        statusHost.innerHTML = `
          <div class="zone-display">
            <div class="zone-price" style="color:${st.zone ? st.zone.color : '#5b6c87'}">${price.toFixed(1)}</div>
            <div class="alert-line" style="justify-content:center;color:${color};background:${hexA2(color)}">${line}</div>
            <div class="zone-meta">
              <div><div class="k">Vùng</div><div class="v">${st.zoneId || '—'}</div></div>
              <div><div class="k">Đuôi đơn vị</div><div class="v">${dec.toFixed(1)}</div></div>
              <div><div class="k">Biên gần nhất</div><div class="v">${st.nearest}</div></div>
            </div>
          </div>`;
      }
      function update() { priceVal.textContent = price.toFixed(1); PP369.Store.set('price', price); App.setTicker(price); draw(); renderStatus(); }
      range.addEventListener('input', () => { price = parseFloat(range.value); update(); });
      update();
      window.addEventListener('resize', draw);
    }
  };

  /* --------- color helpers (mirror simulator) --------- */
  function hexA(hex, a) {
    const m = hex.replace('#', '');
    return `rgba(${parseInt(m.slice(0, 2), 16)},${parseInt(m.slice(2, 4), 16)},${parseInt(m.slice(4, 6), 16)},${a})`;
  }
  function stateColor(state) {
    if (state.indexOf('BUY') >= 0) return { bg: 'rgba(34,197,94,.16)', fg: '#22c55e' };
    if (state.indexOf('SELL') >= 0) return { bg: 'rgba(239,68,68,.16)', fg: '#ef4444' };
    if (state === 'BREACH') return { bg: 'rgba(255,45,85,.18)', fg: '#ff2d55' };
    return { bg: '#182236', fg: '#8a9bb5' };
  }
  function hexA2(cssVar) {
    // dùng cho biến css màu -> nền mờ; fallback đơn giản
    const map = { 'var(--breach)': 'rgba(255,45,85,.12)', 'var(--buy)': 'rgba(34,197,94,.12)', 'var(--sell)': 'rgba(239,68,68,.12)' };
    return map[cssVar] || 'transparent';
  }

  /* --------- Wire navigation --------- */
  navHost.querySelectorAll('.nav-item').forEach((b) => b.addEventListener('click', () => App.go(b.dataset.module)));
  document.getElementById('menuToggle').addEventListener('click', () => document.body.classList.toggle('nav-open'));

  /* --------- Voice Alert toggle --------- */
  const voiceBtn = document.getElementById('voiceToggle');
  function paintVoice() {
    const on = window.VoiceAlert && window.VoiceAlert.enabled;
    voiceBtn.textContent = on ? '🔊' : '🔇';
    voiceBtn.classList.toggle('on', !!on);
  }
  voiceBtn.addEventListener('click', () => {
    if (!window.VoiceAlert) return;
    if (!window.VoiceAlert.supported()) { App.toast('Không hỗ trợ', 'Trình duyệt không hỗ trợ Web Speech API.', 'warning'); return; }
    window.VoiceAlert.enabled = !window.VoiceAlert.enabled;
    paintVoice();
    if (window.VoiceAlert.enabled) window.VoiceAlert.speak('Voice alert enabled.');
  });
  paintVoice();

  // backdrop cho mobile
  const backdrop = document.createElement('div');
  backdrop.className = 'nav-backdrop';
  backdrop.addEventListener('click', () => document.body.classList.remove('nav-open'));
  document.body.appendChild(backdrop);

  // khởi động
  App.go('dashboard');
})();
