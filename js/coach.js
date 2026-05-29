/*
 * coach.js — Module AI Coach PP369 (rule-based, chạy hoàn toàn offline).
 * Phân tích nhật ký giao dịch và đánh giá: tuân thủ SOP, FOMO, "cản tàu", kỷ luật vốn.
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  function rating(score) {
    if (score >= 80) return { label: 'Tốt', cls: 'go', color: 'var(--buy)' };
    if (score >= 55) return { label: 'Khá', cls: '', color: 'var(--warning)' };
    return { label: 'Cần cải thiện', cls: 'nogo', color: 'var(--sell)' };
  }

  function analyze(list) {
    const total = list.length;
    if (!total) return null;

    const wins = list.filter((e) => e.result === 'win').length;
    const okConf = list.filter((e) => e.confirmation === 'ok').length;
    const rightZone = list.filter((e) => !!e.zone).length;
    const fomo = list.filter((e) => e.fomo).length;
    const violate = list.filter((e) => e.violatedDiscipline).length;
    // "Cản tàu": vào lệnh vi phạm xác nhận .4/.6 và thua -> chống lại sóng đẩy.
    const counterTrend = list.filter((e) => e.confirmation === 'no' && e.result === 'loss').length;

    const sopScore = Math.round(((okConf + rightZone) / (total * 2)) * 100);
    const fomoScore = Math.round((1 - fomo / total) * 100);
    const counterScore = Math.round((1 - counterTrend / total) * 100);
    const disciplineScore = Math.round((1 - violate / total) * 100);
    const overall = Math.round((sopScore + fomoScore + counterScore + disciplineScore) / 4);

    const cats = [
      {
        key: 'sop', title: 'Tuân thủ SOP', score: sopScore,
        detail: `${okConf}/${total} lệnh đúng xác nhận .4/.6 · ${rightZone}/${total} lệnh đúng vùng gốc.`,
        advice: sopScore >= 80 ? 'Giữ vững kỷ luật xác nhận đóng nến trước khi vào lệnh.'
          : 'Chỉ vào lệnh khi giá đã đóng trên .4 (Buy) hoặc dưới .6 (Sell). Bỏ qua các setup chưa xác nhận.'
      },
      {
        key: 'fomo', title: 'Kiểm soát FOMO', score: fomoScore,
        detail: `${fomo}/${total} lệnh bị gắn cờ FOMO.`,
        advice: fomoScore >= 80 ? 'Bạn vào lệnh có kế hoạch, ít đuổi giá.'
          : 'Tránh vào lệnh khi giá đã chạy xa vùng gốc. Chờ retest về biên kỹ thuật.'
      },
      {
        key: 'counter', title: 'Cản tàu (chống sóng đẩy)', score: counterScore,
        detail: `${counterTrend}/${total} lệnh đi ngược xác nhận và thua.`,
        advice: counterScore >= 80 ? 'Bạn không cố cản các sóng đẩy mạnh — rất tốt.'
          : 'Khi phá 2 vùng liên tiếp (TREND REVERSAL), đổi tư duy thay vì cản tàu. Cấm gồng ngược xu hướng.'
      },
      {
        key: 'discipline', title: 'Kỷ luật bảo toàn vốn', score: disciplineScore,
        detail: `${violate}/${total} lệnh vi phạm kỷ luật.`,
        advice: disciplineScore >= 80 ? 'Bạn bảo toàn lợi nhuận tốt.'
          : 'Dừng giao dịch ngay khi nguy cơ mất hết lời trong ngày. Không để ngày thắng thành ngày âm.'
      }
    ];

    return { total, wins, winRate: Math.round((wins / total) * 100), overall, cats };
  }

  window.Modules.coach = {
    title: 'AI Coach',
    render(container) {
      const list = PP369.Store.get('journal', []);
      const a = analyze(list);

      if (!a) {
        container.innerHTML = `
          <div class="module">
            <div class="module-head"><h2>AI Coach</h2><p>Trợ lý đánh giá phong cách giao dịch của bạn theo nguyên tắc PP369.</p></div>
            <div class="card center"><div class="journal-empty">Chưa có dữ liệu nhật ký. Hãy ghi vài lệnh trong <b>Trade Journal</b> để AI Coach phân tích.</div>
            <button class="btn primary" id="coGo">Tới Trade Journal</button></div>
          </div>`;
        container.querySelector('#coGo').addEventListener('click', () => window.App.go('journal'));
        return;
      }

      const r = rating(a.overall);
      container.innerHTML = `
        <div class="module">
          <div class="module-head"><h2>AI Coach</h2><p>Phân tích ${a.total} lệnh gần nhất theo nguyên tắc PP369 (rule-based, offline).</p></div>
          <div class="grid cols-3">
            <div class="card center">
              <h3>Điểm tổng quát</h3>
              <div class="stat-value" style="color:${r.color}">${a.overall}</div>
              <div class="verdict-box ${r.cls}" style="margin-top:10px;">${r.label}</div>
            </div>
            <div class="card center"><h3>Win rate</h3><div class="stat-value" style="color:var(--buy)">${a.winRate}%</div><div class="stat-label">${a.wins}/${a.total} lệnh thắng</div></div>
            <div class="card center"><h3>Số lệnh phân tích</h3><div class="stat-value mono">${a.total}</div><div class="stat-label">từ Trade Journal</div></div>
          </div>
          <div class="grid cols-2" style="margin-top:18px;">
            ${a.cats.map((c) => {
              const cr = rating(c.score);
              return `<div class="card">
                <div class="card-title-row"><h3>${c.title}</h3><span class="pill ${cr.cls === 'go' ? 'buy' : cr.cls === 'nogo' ? 'sell' : 'warn'}">${c.score}/100 · ${cr.label}</span></div>
                <div class="check-progress-bar"><div class="check-progress-fill" style="width:${c.score}%;background:${cr.color}"></div></div>
                <p class="muted" style="font-size:13px;margin:12px 0 8px;">${c.detail}</p>
                <div class="alert-line ${cr.cls === 'go' ? 'safe' : cr.cls === 'nogo' ? 'danger' : 'warning'}">💡 ${c.advice}</div>
              </div>`;
            }).join('')}
          </div>
          <div class="card" style="margin-top:18px;">
            <h3>Nhận xét tổng</h3>
            <p class="muted" style="font-size:14px;line-height:1.7;margin:0;">${verdictText(a)}</p>
          </div>
        </div>`;
    }
  };

  function verdictText(a) {
    const weak = a.cats.slice().sort((x, y) => x.score - y.score)[0];
    const strong = a.cats.slice().sort((x, y) => y.score - x.score)[0];
    let t = `Điểm mạnh nhất của bạn là <b>${strong.title}</b> (${strong.score}/100). `;
    t += `Khu vực cần cải thiện nhất là <b>${weak.title}</b> (${weak.score}/100) — ${weak.advice} `;
    if (a.overall >= 80) t += 'Tổng thể bạn đang giao dịch rất kỷ luật theo PP369. Tiếp tục duy trì.';
    else if (a.overall >= 55) t += 'Bạn đã có nền tảng kỷ luật nhưng còn dao động. Tập trung vào xác nhận .4/.6 và quản trị rủi ro.';
    else t += 'Hãy quay lại Learning Mode và SOP Checklist để củng cố nguyên tắc trước khi tăng khối lượng.';
    return t;
  }
})();
