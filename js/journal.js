/*
 * journal.js — Module Trade Journal.
 * Lưu nhật ký giao dịch (LocalStorage) + phân tích hiệu suất.
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  function loadEntries() { return PP369.Store.get('journal', []); }
  function saveEntries(list) { PP369.Store.set('journal', list); }

  function computeStats(list) {
    const total = list.length;
    if (!total) return { total: 0, winRate: 0, discipline: 0, fomo: 0, rightZone: 0, rightRule: 0, wins: 0 };
    const wins = list.filter((e) => e.result === 'win').length;
    const fomo = list.filter((e) => e.fomo).length;
    const discipline = list.filter((e) => e.violatedDiscipline).length;
    const rightZone = list.filter((e) => !!e.zone).length;
    const rightRule = list.filter((e) => e.confirmation === 'ok').length;
    return {
      total,
      wins,
      winRate: Math.round((wins / total) * 100),
      discipline,
      fomo,
      rightZone: Math.round((rightZone / total) * 100),
      rightRule: Math.round((rightRule / total) * 100)
    };
  }

  window.Modules.journal = {
    title: 'Trade Journal',
    render(container) {
      const zoneOptions = PP369.ZONES.map((z) => `<option value="${z.id}">${z.id}</option>`).join('');

      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>Trade Journal</h2>
            <p>Ghi nhật ký từng lệnh và đánh giá tính tuân thủ hệ thống PP369.</p>
          </div>

          <div class="perf-grid" id="perfGrid"></div>

          <div class="grid cols-2">
            <div class="card">
              <h3>Ghi lệnh mới</h3>
              <div class="grid cols-2" style="gap:12px;">
                <div class="form-row"><label class="field">Entry Price</label><input class="input mono" id="jEntry" type="number" step="0.01" placeholder="vd 44.6"/></div>
                <div class="form-row"><label class="field">Zone</label><select id="jZone"><option value="">-- chọn --</option>${zoneOptions}</select></div>
                <div class="form-row"><label class="field">Loại lệnh</label><select id="jSide"><option value="buy">Buy</option><option value="sell">Sell</option></select></div>
                <div class="form-row"><label class="field">Xác nhận .4/.6</label><select id="jConf"><option value="ok">Đúng quy tắc</option><option value="no">Vi phạm</option></select></div>
                <div class="form-row"><label class="field">Wick Rejection</label><select id="jWick"><option value="yes">Có</option><option value="no">Không</option></select></div>
                <div class="form-row"><label class="field">Session</label><select id="jSession"><option value="asia">Á</option><option value="eu">Âu</option><option value="us">Mỹ</option></select></div>
                <div class="form-row"><label class="field">Result</label><select id="jResult"><option value="win">Thắng</option><option value="loss">Thua</option></select></div>
                <div class="form-row"><label class="field">Emotion (tâm lý)</label><input class="input" id="jEmotion" placeholder="vd: bình tĩnh / FOMO"/></div>
              </div>
              <div style="display:flex;gap:18px;margin:6px 0 14px;">
                <label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="jFomo"/> Có FOMO</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="jViolate"/> Vi phạm kỷ luật</label>
              </div>
              <div class="form-row"><label class="field">Screenshot (tuỳ chọn)</label><input class="input" id="jShot" type="file" accept="image/*"/></div>
              <button class="btn primary" id="jSave">Lưu lệnh</button>
            </div>

            <div class="card">
              <div class="card-title-row">
                <h3>Lịch sử giao dịch</h3>
                <div style="display:flex;gap:8px;">
                  <button class="btn ghost sm" id="jPng">🖼 Ảnh</button>
                  <button class="btn ghost sm" id="jPdf">📄 PDF</button>
                  <button class="btn ghost sm" id="jClear">Xoá</button>
                </div>
              </div>
              <div id="jList" style="max-height:520px;overflow:auto;"></div>
            </div>
          </div>
        </div>`;

      const perfGrid = container.querySelector('#perfGrid');
      const listHost = container.querySelector('#jList');

      function renderStats() {
        const s = computeStats(loadEntries());
        perfGrid.innerHTML = `
          <div class="perf-card"><div class="pv" style="color:var(--buy)">${s.winRate}%</div><div class="pl">Win rate (${s.wins}/${s.total})</div></div>
          <div class="perf-card"><div class="pv" style="color:var(--sell)">${s.discipline}</div><div class="pl">Lần vi phạm kỷ luật</div></div>
          <div class="perf-card"><div class="pv" style="color:var(--warning)">${s.fomo}</div><div class="pl">Lần FOMO</div></div>
          <div class="perf-card"><div class="pv" style="color:var(--accent)">${s.rightRule}%</div><div class="pl">Đúng quy tắc .4/.6</div></div>`;
      }

      function renderList() {
        const list = loadEntries();
        if (!list.length) {
          listHost.innerHTML = `<div class="journal-empty">Chưa có lệnh nào được ghi.</div>`;
          return;
        }
        listHost.innerHTML = `<table class="tbl">
          <thead><tr><th>#</th><th>Entry</th><th>Zone</th><th>Lệnh</th><th>.4/.6</th><th>Phiên</th><th>KQ</th><th></th></tr></thead>
          <tbody>
          ${list.map((e, i) => `
            <tr>
              <td class="mono">${i + 1}</td>
              <td class="mono">${e.entry ?? '-'}</td>
              <td>${e.zone || '-'}</td>
              <td><span class="pill ${e.side === 'buy' ? 'buy' : 'sell'}">${e.side === 'buy' ? 'BUY' : 'SELL'}</span></td>
              <td>${e.confirmation === 'ok' ? '✅' : '⚠️'}${e.wick === 'yes' ? ' 〽️' : ''}</td>
              <td>${({ asia: 'Á', eu: 'Âu', us: 'Mỹ' })[e.session] || '-'}</td>
              <td class="${e.result === 'win' ? 'tag-win' : 'tag-loss'}">${e.result === 'win' ? 'WIN' : 'LOSS'}</td>
              <td><button class="btn ghost sm" data-del="${e.id}">✕</button></td>
            </tr>
            ${e.shot ? `<tr><td colspan="8"><img src="${e.shot}" style="max-height:120px;border-radius:8px;border:1px solid var(--border)"/></td></tr>` : ''}
          `).join('')}
          </tbody></table>`;
        listHost.querySelectorAll('[data-del]').forEach((b) => {
          b.addEventListener('click', () => {
            const next = loadEntries().filter((x) => x.id !== b.dataset.del);
            saveEntries(next); renderList(); renderStats();
          });
        });
      }

      function doSave(shotData) {
        const entry = {
          id: 'j' + Date.now(),
          entry: parseFloat(container.querySelector('#jEntry').value) || null,
          zone: container.querySelector('#jZone').value,
          side: container.querySelector('#jSide').value,
          confirmation: container.querySelector('#jConf').value,
          wick: container.querySelector('#jWick').value,
          session: container.querySelector('#jSession').value,
          result: container.querySelector('#jResult').value,
          emotion: container.querySelector('#jEmotion').value,
          fomo: container.querySelector('#jFomo').checked,
          violatedDiscipline: container.querySelector('#jViolate').checked,
          shot: shotData || null,
          ts: Date.now()
        };
        const list = loadEntries(); list.unshift(entry); saveEntries(list);
        renderList(); renderStats();
        window.App.toast('Đã lưu', 'Lệnh đã được ghi vào nhật ký.', 'success');
        container.querySelector('#jEntry').value = '';
        container.querySelector('#jEmotion').value = '';
      }

      container.querySelector('#jSave').addEventListener('click', () => {
        const file = container.querySelector('#jShot').files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = () => doSave(reader.result);
          reader.readAsDataURL(file);
        } else { doSave(null); }
      });
      container.querySelector('#jClear').addEventListener('click', () => {
        if (confirm('Xoá toàn bộ nhật ký?')) { saveEntries([]); renderList(); renderStats(); }
      });
      container.querySelector('#jPng').addEventListener('click', () => exportReport('png'));
      container.querySelector('#jPdf').addEventListener('click', () => exportReport('pdf'));

      function buildReportNode() {
        const list = loadEntries();
        const s = computeStats(list);
        const node = document.createElement('div');
        node.style.cssText = 'position:fixed;left:-9999px;top:0;width:760px;padding:28px;background:#0f1521;color:#e6edf6;font-family:Segoe UI,system-ui,sans-serif;';
        const sLabel = { asia: 'Á', eu: 'Âu', us: 'Mỹ' };
        node.innerHTML = `
          <div style="display:flex;align-items:center;gap:12px;border-bottom:1px solid #1f2c42;padding-bottom:14px;margin-bottom:18px;">
            <div style="width:40px;height:40px;border-radius:10px;background:#2dd4bf;color:#03130f;display:grid;place-items:center;font-weight:800;font-family:monospace;">369</div>
            <div><div style="font-size:20px;font-weight:700;">PP369 Trade Journal</div>
            <div style="font-size:12px;color:#5b6c87;">Xuất ngày ${new Date().toLocaleString('vi-VN')}</div></div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px;">
            <div style="background:#131b2b;border:1px solid #1f2c42;border-radius:10px;padding:14px;text-align:center;"><div style="font-size:24px;font-weight:700;color:#22c55e;font-family:monospace;">${s.winRate}%</div><div style="font-size:11px;color:#5b6c87;">Win rate (${s.wins}/${s.total})</div></div>
            <div style="background:#131b2b;border:1px solid #1f2c42;border-radius:10px;padding:14px;text-align:center;"><div style="font-size:24px;font-weight:700;color:#ef4444;font-family:monospace;">${s.discipline}</div><div style="font-size:11px;color:#5b6c87;">Vi phạm kỷ luật</div></div>
            <div style="background:#131b2b;border:1px solid #1f2c42;border-radius:10px;padding:14px;text-align:center;"><div style="font-size:24px;font-weight:700;color:#f59e0b;font-family:monospace;">${s.fomo}</div><div style="font-size:11px;color:#5b6c87;">FOMO</div></div>
            <div style="background:#131b2b;border:1px solid #1f2c42;border-radius:10px;padding:14px;text-align:center;"><div style="font-size:24px;font-weight:700;color:#2dd4bf;font-family:monospace;">${s.rightRule}%</div><div style="font-size:11px;color:#5b6c87;">Đúng .4/.6</div></div>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead><tr>${['#', 'Entry', 'Zone', 'Lệnh', '.4/.6', 'Wick', 'Phiên', 'KQ', 'Tâm lý'].map((h) => `<th style="text-align:left;padding:8px 10px;border-bottom:1px solid #233149;color:#5b6c87;font-size:11px;">${h}</th>`).join('')}</tr></thead>
            <tbody>
              ${list.length ? list.map((e, i) => `<tr>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;font-family:monospace;">${i + 1}</td>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;font-family:monospace;">${e.entry ?? '-'}</td>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;">${e.zone || '-'}</td>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;color:${e.side === 'buy' ? '#22c55e' : '#ef4444'};font-weight:700;">${e.side === 'buy' ? 'BUY' : 'SELL'}</td>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;">${e.confirmation === 'ok' ? 'OK' : 'VP'}</td>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;">${e.wick === 'yes' ? 'Có' : '-'}</td>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;">${sLabel[e.session] || '-'}</td>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;color:${e.result === 'win' ? '#22c55e' : '#ef4444'};font-weight:700;">${e.result === 'win' ? 'WIN' : 'LOSS'}</td>
                <td style="padding:8px 10px;border-bottom:1px solid #1f2c42;color:#8a9bb5;">${(e.emotion || '').slice(0, 16)}</td>
              </tr>`).join('') : '<tr><td colspan="9" style="padding:20px;text-align:center;color:#5b6c87;">Chưa có lệnh nào.</td></tr>'}
            </tbody>
          </table>
          <div style="margin-top:16px;font-size:11px;color:#5b6c87;font-style:italic;">"PP369 không dựa trên dự đoán. PP369 dựa trên xác nhận."</div>`;
        return node;
      }

      async function exportReport(kind) {
        if (typeof html2canvas === 'undefined') {
          window.App.toast('Thiếu thư viện', 'Không tải được html2canvas. Hãy chạy qua web server.', 'warning');
          return;
        }
        const node = buildReportNode();
        document.body.appendChild(node);
        try {
          const canvas = await html2canvas(node, { backgroundColor: '#0f1521', scale: 2 });
          if (kind === 'png') {
            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = `pp369-journal-${Date.now()}.png`;
            a.click();
            window.App.toast('Đã xuất ảnh', 'File PNG đã được tải về.', 'success');
          } else {
            const jsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
            if (!jsPDFCtor) { window.App.toast('Thiếu thư viện', 'Không tải được jsPDF.', 'warning'); return; }
            const img = canvas.toDataURL('image/png');
            const pdf = new jsPDFCtor({ orientation: 'p', unit: 'pt', format: 'a4' });
            const pw = pdf.internal.pageSize.getWidth();
            const ph = pdf.internal.pageSize.getHeight();
            const ratio = Math.min(pw / canvas.width, ph / canvas.height);
            const w = canvas.width * ratio, h = canvas.height * ratio;
            pdf.addImage(img, 'PNG', (pw - w) / 2, 20, w, h);
            pdf.save(`pp369-journal-${Date.now()}.pdf`);
            window.App.toast('Đã xuất PDF', 'File PDF đã được tải về.', 'success');
          }
        } catch (e) {
          window.App.toast('Lỗi xuất', String(e.message || e), 'danger');
        } finally {
          node.remove();
        }
      }

      renderStats();
      renderList();
    }
  };
})();
