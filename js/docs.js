/*
 * docs.js — Module Tài liệu PP369.
 * Hiển thị tài liệu tham khảo: ảnh sơ đồ (docs/S369.png) và tài liệu PDF (docs/S369.pdf).
 */
(function () {
  'use strict';
  window.Modules = window.Modules || {};

  const IMG_SRC = 'docs/S369.jpg';
  const PDF_SRC = 'docs/S369.pdf';

  window.Modules.docs = {
    title: 'Tài liệu PP369',
    render(container) {
      container.innerHTML = `
        <div class="module">
          <div class="module-head">
            <h2>Tài liệu PP369</h2>
            <p>Tài liệu tham khảo gốc của phương pháp: sơ đồ vùng giá và tài liệu chi tiết (PDF).</p>
          </div>

          <div class="card" style="margin-bottom:18px;">
            <div class="card-title-row">
              <h3>Sơ đồ vùng giá (S369.jpg)</h3>
              <a class="btn ghost sm" href="${IMG_SRC}" target="_blank" rel="noopener">Mở ảnh ↗</a>
            </div>
            <div id="docImgWrap" class="doc-img-wrap">
              <img id="docImg" class="doc-img" alt="Sơ đồ vùng giá PP369 (S369.jpg)" />
            </div>
          </div>

          <div class="card">
            <div class="card-title-row">
              <h3>Tài liệu S369 (PDF)</h3>
              <div style="display:flex;gap:8px;">
                <a class="btn ghost sm" href="${PDF_SRC}" target="_blank" rel="noopener">Mở tab mới ↗</a>
                <a class="btn ghost sm" href="${PDF_SRC}" download>Tải về ⤓</a>
              </div>
            </div>
            <div class="doc-pdf-wrap">
              <object id="docPdf" data="${PDF_SRC}" type="application/pdf" class="doc-pdf">
                <div class="doc-fallback">
                  <p>Trình duyệt không nhúng được PDF trực tiếp.</p>
                  <a class="btn primary" href="${PDF_SRC}" target="_blank" rel="noopener">Mở S369.pdf</a>
                </div>
              </object>
            </div>
          </div>
        </div>`;

      // Xử lý ảnh: hiển thị thông báo thay thế nếu chưa có file.
      const img = container.querySelector('#docImg');
      const wrap = container.querySelector('#docImgWrap');
      img.addEventListener('error', () => {
        wrap.innerHTML = `
          <div class="doc-fallback">
            <div style="font-size:34px;">🖼️</div>
            <p>Chưa tìm thấy <code>${IMG_SRC}</code>.</p>
            <p class="muted" style="font-size:13px;">Hãy thêm file ảnh <b>S369.jpg</b> vào thư mục <code>docs/</code> rồi tải lại trang.</p>
          </div>`;
      });
      // gán src sau khi đã gắn handler để bắt được lỗi tải
      img.src = IMG_SRC;
    }
  };
})();
