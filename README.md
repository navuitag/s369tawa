# PP369 Trading Assistant Web App

Ứng dụng web hỗ trợ **học và thực hành phương pháp giao dịch PP369**. Chạy hoàn toàn bằng
HTML + CSS + Vanilla JavaScript (ES6+), **không cần backend**, hoạt động offline trên trình duyệt.

> "PP369 không dựa trên dự đoán. PP369 dựa trên xác nhận."

## Tính năng (14 module)

| Module | Mô tả |
|---|---|
| **Dashboard** | Trạng thái phiên (Á/Âu/Mỹ), Current Zone, Signal State, cảnh báo hệ thống |
| **Learning Mode** | Flashcards · Quiz · Memory Training cho kiến thức cốt lõi PP369 |
| **Zone Visualizer** | Bản đồ vùng giao thoa, biên kỹ thuật, highlight .4/.6, bậc thang tịnh tiến |
| **Signal Simulator** | Tạo/kéo giá nến, engine tự đánh giá tín hiệu Buy/Sell |
| **Trade Journal** | Ghi nhật ký giao dịch + phân tích hiệu suất + **xuất PDF/ảnh** |
| **SOP Checklist** | Checklist bắt buộc trước khi vào lệnh |
| **Risk Control** | 4 quy tắc cứng bảo vệ vốn + khoá nút trade |
| **Replay Training** | Phát lại dữ liệu giả lập, ra quyết định và chấm điểm phản xạ |
| **Luyện tập Chart** | Biểu đồ nến kiểu TradingView — XAUUSD **6 tháng** (**M15** gốc, ~17.5k nến), pan/zoom, replay, overlay vùng PP369 |
| **AI Coach** *(nâng cao)* | Phân tích nhật ký theo SOP / FOMO / "cản tàu" / kỷ luật vốn (rule-based, offline) |
| **Heatmap** *(nâng cao)* | Cường độ phản ứng & wick rejection theo từng vùng giao thoa |
| **Auto Detection** *(nâng cao)* | Dán chuỗi giá (close hoặc OHLC) → tự dò vùng, ngưỡng .4/.6, breach và cảnh báo từng nến |
| **Trading Analytics** *(nâng cao)* | Equity curve (R), winrate luỹ kế, phân bổ lệnh theo vùng & phiên (biểu đồ Canvas) |
| **Tài liệu PP369** | Hiển thị sơ đồ vùng giá (`docs/S369.jpg`) và nhúng tài liệu (`docs/S369.pdf`) |

### Tính năng nâng cao khác
- **Voice Alert** (nút loa trên thanh trên cùng): đọc to cảnh báo bằng Web Speech API — *"Price closed above 26.6"*, *"Trend reversal confirmed"*, *"Stop trading now"*…
- **Xuất PDF / Ảnh nhật ký**: trong Trade Journal, dùng jsPDF + html2canvas (đã vendor sẵn trong `js/vendor/` để chạy offline).

## Logic nghiệp vụ cốt lõi

- **Vùng giao thoa:** `09-13`, `19-23`, `49-53`, `79-83`
- **Quy tắc .4:** Buy hợp lệ khi đóng nến **trên** mức `.4` (vd `44.4`).
- **Quy tắc .6:** Sell hợp lệ khi đóng nến **dưới** mức `.6`; đóng tại/trên `X6.6` → biên bị phá.
- **Phá 2 vùng liên tiếp** → `TREND REVERSAL` (đổi tư duy, cấm cản tàu).
- **Cảnh báo:** `SELL INVALIDATED` (>26.6), `BUY FAILED` (<44.4), `NO MORE SELL` (>56.6), `STOP TRADING` (mất hết lời ngày).

## Cách chạy

Vì module **Replay** và **Luyện tập Chart** nạp dữ liệu qua `fetch`, nên chạy qua một web server cục bộ ngay tại thư mục gốc dự án:

```bash
python3 -m http.server 8099
# Mở http://localhost:8099
```

Hoặc mở trực tiếp `index.html` bằng trình duyệt — ứng dụng vẫn chạy, riêng Replay dùng dữ liệu nhúng sẵn (fallback).

## Cấu trúc thư mục

```
.
├── index.html                     # Khung SPA + sidebar + nạp script
├── README.md
├── css/
│   ├── style.css                  # Nền tảng, layout, theme dark, responsive
│   ├── dashboard.css              # Dashboard, Learning, Journal, Checklist, Risk
│   └── charts.css                 # Zone Visualizer, Simulator, Replay, Tài liệu
├── js/
│   ├── zones.js                   # Core engine PP369 (vùng, .4/.6, breach, cảnh báo)
│   ├── voice.js                   # Voice Alert (Web Speech API)
│   ├── checklist.js               # SOP Checklist
│   ├── risk-control.js            # Risk Control
│   ├── journal.js                 # Trade Journal + xuất PDF/ảnh
│   ├── simulator.js               # Signal Simulator + bộ vẽ nến CandleChart
│   ├── replay.js                  # Replay Training
│   ├── chart-engine.js            # Engine biểu đồ luyện tập (pan/zoom/crosshair)
│   ├── practice.js                # Luyện tập Chart (6 tháng XAU)
│   ├── coach.js                   # AI Coach (nâng cao)
│   ├── heatmap.js                 # Heatmap vùng (nâng cao)
│   ├── autodetect.js              # Auto Detection (nâng cao)
│   ├── analytics.js               # Trading Analytics (nâng cao)
│   ├── docs.js                    # Tài liệu PP369 (hiển thị S369.jpg + S369.pdf)
│   ├── app.js                     # Router + Dashboard + Learning + Zone Visualizer
│   └── vendor/
│       ├── html2canvas.min.js     # Xuất ảnh
│       └── jspdf.umd.min.js       # Xuất PDF
├── data/
│   ├── sample-data.json           # Dữ liệu nến giả lập (Replay)
│   ├── xau-6m-m15.json            # XAUUSD M15 ~6 tháng (Luyện tập Chart — gốc)
│   └── xau-6m-h1.json             # XAUUSD H1 ~6 tháng (dự phòng / tổng hợp)
├── scripts/
│   └── generate-xau-6m.py         # Tạo lại file dữ liệu 6 tháng
└── docs/
    ├── PP369 Trading Assistant Web App.md   # Tài liệu đặc tả (nguồn yêu cầu)
    ├── S369.pdf                   # Tài liệu PDF (hiển thị trong module Tài liệu)
    └── S369.jpg                   # Sơ đồ vùng giá (module Tài liệu tham chiếu)
```

## Lưu trữ dữ liệu

Toàn bộ dữ liệu (nhật ký, checklist, thông số rủi ro, giá) lưu trong **LocalStorage** của trình duyệt
dưới namespace `pp369:*`. Không có dữ liệu nào gửi ra ngoài.

## Công nghệ

- HTML5 / CSS3 (dark mode "cyber finance", responsive Desktop/Tablet/Mobile)
- Vanilla JavaScript ES6+ — biểu đồ nến vẽ thủ công bằng Canvas API
- Web Speech API cho Voice Alert (có sẵn trong trình duyệt)
- jsPDF + html2canvas (vendor cục bộ trong `js/vendor/`) cho xuất PDF/ảnh → vẫn chạy offline thật sự

## Miễn trừ trách nhiệm

Đây là công cụ **huấn luyện tư duy & luyện tập**, không phải khuyến nghị đầu tư. Dữ liệu giá là giả lập.
