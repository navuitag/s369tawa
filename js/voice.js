/*
 * voice.js — Voice Alert engine dùng Web Speech API (SpeechSynthesis).
 * Đọc to các cảnh báo hệ thống PP369. Không phụ thuộc thư viện ngoài.
 */
(function (global) {
  'use strict';

  // Câu thoại tương ứng từng cảnh báo (mục 17 đặc tả).
  const PHRASES = {
    SELL_INVALIDATED: 'Price closed above 26.6. Sell invalidated.',
    BUY_FAILED: 'Price closed below 44.4. Buy failed.',
    TREND_REVERSAL: 'Trend reversal confirmed.',
    STOP_TRADING: 'Stop trading now.',
    NO_MORE_SELL: 'Price above 56.6. No more sell.',
    SAFE_BUY: 'Safe buy confirmed.'
  };

  const LABEL_TO_CODE = {
    'SELL INVALIDATED': 'SELL_INVALIDATED',
    'BUY FAILED': 'BUY_FAILED',
    'TREND REVERSAL': 'TREND_REVERSAL',
    'STOP TRADING': 'STOP_TRADING',
    'NO MORE SELL': 'NO_MORE_SELL',
    'SAFE BUY CONFIRMED': 'SAFE_BUY'
  };

  const VoiceAlert = {
    get enabled() { return PP369.Store.get('voice', false); },
    set enabled(v) { PP369.Store.set('voice', !!v); },

    supported() {
      return typeof global.speechSynthesis !== 'undefined' && typeof global.SpeechSynthesisUtterance !== 'undefined';
    },

    speak(text) {
      if (!this.enabled || !this.supported() || !text) return;
      try {
        const u = new global.SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.rate = 1; u.pitch = 1; u.volume = 1;
        global.speechSynthesis.cancel();
        global.speechSynthesis.speak(u);
      } catch (e) { /* no-op */ }
    },

    // Đọc theo mã cảnh báo; fallback đọc label thô nếu không có câu mẫu.
    announce(code, fallbackLabel) {
      this.speak(PHRASES[code] || fallbackLabel);
    },

    // Đọc dựa trên nhãn hiển thị (vd "SELL INVALIDATED").
    announceByLabel(label) {
      const code = LABEL_TO_CODE[label];
      if (code) this.speak(PHRASES[code]);
    },

    test() {
      const prev = this.enabled;
      this.enabled = true;
      this.speak('PP369 voice alert is active.');
      this.enabled = prev;
    }
  };

  global.VoiceAlert = VoiceAlert;
})(window);
