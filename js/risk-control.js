/*
 * risk-control.js — Module Risk Control.
 * 4 quy tắc cứng bảo vệ tài khoản (đặc tả mục 10) + khoá nút trade.
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  // Trạng thái rủi ro toàn cục, dùng chung cho topbar badge.
  const RiskState = {
    get() {
      return PP369.Store.get('risk', {
        dailyProfit: 0,
        currentPnl: 0,
        breachCount: 0,
        lastClose: 0,
        locked: false
      });
    },
    set(s) { PP369.Store.set('risk', s); },

    // Đánh giá toàn bộ quy tắc, trả về trạng thái + cảnh báo.
    evaluate() {
      const s = this.get();
      const flags = PP369.timeRiskFlags();
      const rules = [];

      // Rule 1: mất toàn bộ lợi nhuận trong ngày -> khoá trade
      const lostAll = s.dailyProfit > 0 && s.currentPnl <= 0;
      rules.push({
        no: 1,
        title: 'Mất toàn bộ lợi nhuận trong ngày',
        desc: 'Nếu lãi trong ngày bị xoá sạch → KHÓA NÚT TRADE.',
        triggered: lostAll,
        status: lostAll ? 'STOP TRADING' : 'OK'
      });

      // Rule 2: phá 2 vùng liên tiếp -> cảnh báo đổi tư duy
      const reversal = PP369.trendReversal(s.breachCount);
      rules.push({
        no: 2,
        title: 'Phá 2 vùng liên tiếp',
        desc: 'Tín hiệu sóng đẩy mạnh → đổi tư duy Buy/Sell, cấm cản tàu.',
        triggered: reversal,
        status: reversal ? 'TREND REVERSAL' : 'OK'
      });

      // Rule 3: vượt 56.6 -> dừng mọi chiến lược Sell
      const noSell = s.lastClose > 56.6;
      rules.push({
        no: 3,
        title: 'Vượt ngưỡng 56.6',
        desc: 'Dừng mọi chiến lược SELL, cắt toàn bộ vị thế Sell.',
        triggered: noSell,
        status: noSell ? 'NO MORE SELL' : 'OK'
      });

      // Rule 4: cuối tuần / cuối tháng -> cảnh báo biến động
      const timeRisk = flags.isWeekend || flags.isMonthEnd;
      rules.push({
        no: 4,
        title: 'Cuối tuần / Cuối tháng',
        desc: 'Thanh khoản ảo, biến động mạnh → giảm khối lượng hoặc đứng ngoài.',
        triggered: timeRisk,
        status: timeRisk ? 'HIGH VOLATILITY' : 'OK'
      });

      const locked = lostAll;
      let level = 'safe';
      if (locked) level = 'locked';
      else if (reversal || noSell || timeRisk) level = 'warning';

      return { rules, locked, level, flags, state: s };
    }
  };
  window.RiskControl = RiskState;

  window.Modules.risk = {
    title: 'Risk Control',
    render(container) {
      const s = RiskState.get();
      const ev = RiskState.evaluate();

      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>Risk Control</h2>
            <p>Bảo vệ vốn trước khi tối ưu lợi nhuận. Các quy tắc cứng không thể thương lượng.</p>
          </div>
          <div class="grid cols-2">
            <div class="card">
              <h3>Thông số phiên</h3>
              <div class="risk-inputs">
                <div class="form-row">
                  <label class="field">Lợi nhuận đã có trong ngày</label>
                  <input class="input mono" id="rkDaily" type="number" step="0.01" value="${s.dailyProfit}" />
                </div>
                <div class="form-row">
                  <label class="field">Lãi/Lỗ hiện tại</label>
                  <input class="input mono" id="rkPnl" type="number" step="0.01" value="${s.currentPnl}" />
                </div>
                <div class="form-row">
                  <label class="field">Số vùng đã phá liên tiếp</label>
                  <input class="input mono" id="rkBreach" type="number" step="1" min="0" value="${s.breachCount}" />
                </div>
                <div class="form-row">
                  <label class="field">Giá đóng nến gần nhất</label>
                  <input class="input mono" id="rkClose" type="number" step="0.01" value="${s.lastClose}" />
                </div>
              </div>
              <button class="btn primary" id="rkApply">Cập nhật & đánh giá</button>
            </div>
            <div class="card">
              <h3>Trạng thái nút Trade</h3>
              <div id="rkLockArea"></div>
            </div>
          </div>
          <div class="card" style="margin-top:18px;">
            <h3>Quy tắc cứng</h3>
            <div id="rkRules"></div>
          </div>
        </div>`;

      function paint() {
        const e = RiskState.evaluate();
        const rulesHost = container.querySelector('#rkRules');
        rulesHost.innerHTML = e.rules.map((r) => `
          <div class="rule-card ${r.triggered ? 'triggered' : ''}">
            <div class="rule-no">${r.no}</div>
            <div class="rule-body">
              <h4>${r.title}</h4>
              <p>${r.desc}</p>
            </div>
            <div class="rule-status" style="color:${r.triggered ? 'var(--breach)' : 'var(--buy)'}">${r.status}</div>
          </div>`).join('');

        const lockArea = container.querySelector('#rkLockArea');
        if (e.locked) {
          lockArea.innerHTML = `
            <div class="lock-screen">
              <div class="lock-ico">🔒</div>
              <h3>TRADE LOCKED</h3>
              <p class="muted">Bạn đã mất toàn bộ lợi nhuận trong ngày. Nút giao dịch bị khoá để bảo vệ vốn.</p>
              <button class="btn sell" id="rkUnlock" style="margin-top:12px;">Mở khoá (kết thúc phiên)</button>
            </div>`;
          lockArea.querySelector('#rkUnlock').addEventListener('click', () => {
            const st = RiskState.get(); st.dailyProfit = 0; st.currentPnl = 0; RiskState.set(st);
            paint(); window.App.refreshRiskBadge();
          });
        } else {
          const warn = e.level === 'warning';
          lockArea.innerHTML = `
            <div class="lock-screen">
              <div class="lock-ico">${warn ? '⚠️' : '🟢'}</div>
              <h3 style="color:${warn ? 'var(--warning)' : 'var(--buy)'}">${warn ? 'CẨN TRỌNG' : 'TRADE ENABLED'}</h3>
              <p class="muted">${warn ? 'Có quy tắc cảnh báo đang kích hoạt. Cân nhắc giảm khối lượng hoặc đứng ngoài.' : 'Tất cả quy tắc trong ngưỡng an toàn. Vẫn phải tuân thủ SOP.'}</p>
              <button class="btn ${warn ? 'sell' : 'buy'}" disabled style="margin-top:12px;">${warn ? 'TRADE (rủi ro cao)' : 'TRADE'}</button>
            </div>`;
        }
        window.App.refreshRiskBadge();
      }

      container.querySelector('#rkApply').addEventListener('click', () => {
        const st = RiskState.get();
        st.dailyProfit = parseFloat(container.querySelector('#rkDaily').value) || 0;
        st.currentPnl = parseFloat(container.querySelector('#rkPnl').value) || 0;
        st.breachCount = parseInt(container.querySelector('#rkBreach').value, 10) || 0;
        st.lastClose = parseFloat(container.querySelector('#rkClose').value) || 0;
        RiskState.set(st);
        paint();
        const e = RiskState.evaluate();
        if (e.locked) window.App.toast('STOP TRADING', 'Mất hết lời trong ngày — nút trade đã khoá.', 'critical');
      });

      paint();
    }
  };
})();
