/*
 * checklist.js — Module SOP Checklist.
 * Ép người dùng tuân thủ quy trình kiểm tra trước khi vào lệnh (SOP PP369 mục 6).
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  const GROUPS = [
    {
      title: 'Vị trí',
      items: [
        { id: 'pos1', text: 'Giá đang ở vùng giao thoa nào? (09-13 / 19-23 / 49-53 / 79-83)', hint: 'Xác định vùng gốc trước khi cân nhắc lệnh.' },
        { id: 'pos2', text: 'Biên kỹ thuật gần nhất là gì?', hint: '06 / 16 / 26 / 46 / 56 / 76 / 86.' }
      ]
    },
    {
      title: 'Logic xác nhận',
      items: [
        { id: 'log1', text: 'Đã đóng nến trên mức .4 chưa? (điều kiện Buy)', hint: 'VD Buy 3x phải đóng trên 34.4 (M1/M5/M15).' },
        { id: 'log2', text: 'Đã đóng dưới mức .6 chưa? (điều kiện Sell)', hint: 'Đóng tại/trên X6.6 → biên trên bị phá.' },
        { id: 'log3', text: 'Có wick rejection (rút râu) tại các mức .6 phụ không?', hint: '13.6 / 14.6 / 15.6 — xác nhận bậc thang.' }
      ]
    },
    {
      title: 'Điều kiện thời gian',
      items: [
        { id: 'tim1', text: 'Đang ở phiên nào? (Á / Âu / Mỹ)', hint: 'Mỗi phiên có đặc tính biến động riêng.' },
        { id: 'tim2', text: 'Có trùng thời điểm cuối tuần / cuối tháng không?', hint: 'Thanh khoản ảo, giá dễ đi ngược quy tắc.' }
      ]
    },
    {
      title: 'Quản trị rủi ro',
      items: [
        { id: 'rsk1', text: 'Nếu thua lệnh này có mất hết lời trong ngày không?', hint: 'Nếu CÓ → DỪNG LẠI. Đây là giới hạn đỏ.' }
      ]
    },
    {
      title: 'Kế hoạch thoát lệnh',
      items: [
        { id: 'exit1', text: 'Điểm Retest dự kiến để thoát lệnh ở đâu?', hint: 'Khi giá vi phạm biên 26.6 / 46.6 / 56.6.' },
        { id: 'exit2', text: 'Điểm invalidation (huỷ kèo) ở đâu?', hint: 'Vượt mức này thì kế hoạch sai → thoát.' }
      ]
    }
  ];

  const ALL_IDS = GROUPS.flatMap((g) => g.items.map((i) => i.id));

  window.Modules.checklist = {
    title: 'SOP Checklist',
    render(container) {
      const saved = PP369.Store.get('checklist', {});
      const groupsHtml = GROUPS.map((g) => `
        <div class="check-group">
          <h4>${g.title}</h4>
          ${g.items.map((it) => `
            <label class="check-item ${saved[it.id] ? 'checked' : ''}" data-wrap="${it.id}">
              <input type="checkbox" data-cid="${it.id}" ${saved[it.id] ? 'checked' : ''} />
              <div>
                <div class="ci-text">${it.text}</div>
                <div class="ci-hint">${it.hint}</div>
              </div>
            </label>`).join('')}
        </div>`).join('');

      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>SOP Checklist</h2>
            <p>Hoàn tất toàn bộ checklist trước khi vào lệnh. PP369 dựa trên xác nhận, không dự đoán.</p>
          </div>
          <div class="grid cols-2">
            <div class="card">
              ${groupsHtml}
            </div>
            <div>
              <div class="card">
                <h3>Tiến độ tuân thủ</h3>
                <div class="check-progress-bar"><div class="check-progress-fill" id="ckFill" style="width:0%"></div></div>
                <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:13px;">
                  <span class="muted" id="ckCount">0 / ${ALL_IDS.length}</span>
                  <span class="mono" id="ckPct">0%</span>
                </div>
                <div class="verdict-box nogo" id="ckVerdict" style="margin-top:18px;">⛔ CHƯA ĐỦ ĐIỀU KIỆN VÀO LỆNH</div>
                <div style="display:flex;gap:10px;margin-top:16px;">
                  <button class="btn ghost sm" id="ckReset">Làm lại</button>
                </div>
              </div>
              <div class="card" style="margin-top:18px;">
                <h3>Nguyên tắc tối thượng</h3>
                <p class="muted" style="font-size:13px;line-height:1.6;margin:0;">
                  Không để một ngày đang thắng chuyển thành ngày âm vốn. Nếu lệnh này có thể khiến tài khoản
                  mất hết số lời trong ngày → <b style="color:var(--breach)">DỪNG LẠI</b>.
                </p>
              </div>
            </div>
          </div>
        </div>`;

      const fill = container.querySelector('#ckFill');
      const count = container.querySelector('#ckCount');
      const pct = container.querySelector('#ckPct');
      const verdict = container.querySelector('#ckVerdict');

      function update() {
        const state = PP369.Store.get('checklist', {});
        const done = ALL_IDS.filter((id) => state[id]).length;
        const ratio = Math.round((done / ALL_IDS.length) * 100);
        fill.style.width = ratio + '%';
        count.textContent = `${done} / ${ALL_IDS.length}`;
        pct.textContent = ratio + '%';
        if (done === ALL_IDS.length) {
          verdict.className = 'verdict-box go';
          verdict.textContent = '✅ ĐỦ ĐIỀU KIỆN — Tuân thủ SOP đầy đủ';
        } else {
          verdict.className = 'verdict-box nogo';
          verdict.textContent = '⛔ CHƯA ĐỦ ĐIỀU KIỆN VÀO LỆNH';
        }
      }

      container.querySelectorAll('input[data-cid]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const state = PP369.Store.get('checklist', {});
          state[cb.dataset.cid] = cb.checked;
          PP369.Store.set('checklist', state);
          cb.closest('.check-item').classList.toggle('checked', cb.checked);
          update();
        });
      });
      container.querySelector('#ckReset').addEventListener('click', () => {
        PP369.Store.set('checklist', {});
        window.App.go('checklist');
      });

      update();
    }
  };
})();
