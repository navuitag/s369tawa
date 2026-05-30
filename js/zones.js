/*
 * zones.js — Core engine logic phương pháp PP369.
 * Chứa định nghĩa vùng giao thoa, biên kỹ thuật, quy tắc .4/.6,
 * phát hiện breach, sinh cảnh báo và các tiện ích chung.
 * Toàn bộ logic chạy thuần client, không phụ thuộc backend.
 */
(function (global) {
  'use strict';

  // 4 vùng giao thoa chính theo SOP PP369.
  const ZONES = [
    { id: '09-13', low: 9, high: 13, support: 6, resistance: 16, breach: 16.6, color: '#22c55e', name: 'Xanh lá' },
    { id: '19-23', low: 19, high: 23, support: 16, resistance: 26, breach: 26.6, color: '#f59e0b', name: 'Cam' },
    { id: '49-53', low: 49, high: 53, support: 46, resistance: 56, breach: 56.6, color: '#3b82f6', name: 'Xanh dương' },
    { id: '79-83', low: 79, high: 83, support: 76, resistance: 86, breach: 86.6, color: '#a855f7', name: 'Tím' }
  ];

  const TECH_BORDERS = [6, 16, 26, 46, 56, 76, 86];

  // ----- Logic vùng -----
  function detectZone(price) {
    for (const z of ZONES) {
      if (price >= z.low && price <= z.high) return z.id;
    }
    return null;
  }

  function getZone(id) {
    return ZONES.find((z) => z.id === id) || null;
  }

  // Biên kỹ thuật gần nhất với mức giá.
  function nearestBorder(price) {
    let best = TECH_BORDERS[0];
    let dist = Math.abs(price - best);
    for (const b of TECH_BORDERS) {
      const d = Math.abs(price - b);
      if (d < dist) { dist = d; best = b; }
    }
    return best;
  }

  // Phần lẻ đơn vị 10 giá (vd 44.4 -> 4.4) để kiểm tra ngưỡng .4/.6.
  function unitDecimal(price) {
    return price - Math.floor(price / 10) * 10; // 0..10
  }

  // ----- Fractal (giá thật: XAU 2652 → block 2600, vị trí 52.4) -----
  function blockBase(price) {
    return Math.floor(price / 100) * 100;
  }

  function relPrice(price) {
    return price - blockBase(price);
  }

  function midline44(block) {
    return block + 44.4;
  }

  function midline66(block) {
    return block + 66.6;
  }

  function detectZoneFractal(price) {
    return detectZone(relPrice(price));
  }

  function getZoneFractal(price) {
    const id = detectZoneFractal(price);
    if (!id) return null;
    const z = getZone(id);
    const base = blockBase(price);
    return {
      ...z,
      base,
      lowAbs: base + z.low,
      highAbs: base + z.high,
      supportAbs: base + z.support,
      resistanceAbs: base + z.resistance,
      breachAbs: base + z.breach
    };
  }

  function zoneStatusFractal(price, closePrice) {
    const base = blockBase(price);
    const r = relPrice(price);
    const c = closePrice == null ? r : relPrice(closePrice);
    const st = zoneStatus(r, c);
    const dec = unitDecimal(c);
    const mid44 = base + 44.4;
    const mid66 = base + 66.6;
    const zf = st.zone ? getZoneFractal(price) : null;
    return {
      ...st,
      base,
      relPrice: +r.toFixed(2),
      relClose: +c.toFixed(2),
      mid44,
      mid66,
      zoneFractal: zf
    };
  }

  function signalStateFractal(candle, breachCount) {
    const c = relPrice(candle.c);
    const h = relPrice(candle.h);
    const fake = { o: c, h, l: c, c };
    return signalState(fake, breachCount);
  }

  function evaluateAlertsFractal(closePrice, ctx) {
    ctx = ctx || {};
    const r = relPrice(closePrice);
    const dec = unitDecimal(r);
    const z = getZone(detectZone(r));
    const alerts = [];
    const push = (code, label, level) => alerts.push({ code, label, level });

    if (z && r > z.breach) push('SELL_INVALIDATED', 'SELL INVALIDATED', 'danger');
    if (dec < 4.4 - 1e-9 && ctx.context === 'buy-zone') push('BUY_FAILED', 'BUY FAILED', 'danger');
    if (trendReversal(ctx.breachCount || 0)) push('TREND_REVERSAL', 'TREND REVERSAL', 'danger');
    if (ctx.lostDailyProfit) push('STOP_TRADING', 'STOP TRADING', 'critical');
    if (r > 56.6 - 1e-9) push('NO_MORE_SELL', 'NO MORE SELL', 'warning');
    if (isValidBuy(r) && ctx.wickRejection && ctx.breachSafe) {
      push('SAFE_BUY', 'SAFE BUY CONFIRMED', 'safe');
    }
    const tr = (Math.abs(r - 4.4) < 0.35) || (Math.abs(r - 24.4) < 0.35) ||
      (Math.abs(r - 44.4) < 0.35) || (Math.abs(r - 74.4) < 0.35);
    if (tr) push('TRANSITION_ZONE', 'Vùng chuyển giao .4.4', 'warning');
    return alerts;
  }

  /** Vùng PP369 trong khoảng giá [min,max] (để vẽ overlay biểu đồ). */
  function zonesInRange(minP, maxP) {
    const out = [];
    const b0 = blockBase(minP) - 100;
    const b1 = blockBase(maxP) + 200;
    for (let base = b0; base <= b1; base += 100) {
      ZONES.forEach((z) => {
        out.push({
          ...z,
          base,
          lowAbs: base + z.low,
          highAbs: base + z.high,
          breachAbs: base + z.breach,
          supportAbs: base + z.support,
          resistanceAbs: base + z.resistance
        });
      });
    }
    return out.filter((z) => z.highAbs >= minP - 5 && z.lowAbs <= maxP + 5);
  }

  // ----- Quy tắc xác nhận -----
  // Buy hợp lệ khi đóng nến trên mức .4 của đơn vị (vd 44.4).
  function isValidBuy(closePrice) {
    return unitDecimal(closePrice) > 4.4 - 1e-9;
  }

  // Sell hợp lệ khi đóng nến DƯỚI mức .6 của biên (đóng tại/trên X6.6 = biên bị phá).
  function isValidSell(closePrice) {
    return unitDecimal(closePrice) < 6.6 - 1e-9;
  }

  // Phá 2 vùng liên tiếp -> đảo chiều xu hướng.
  function trendReversal(breachCount) {
    return breachCount >= 2;
  }

  // ----- Trạng thái Current Zone cho Dashboard -----
  function zoneStatus(price, closePrice) {
    const c = closePrice == null ? price : closePrice;
    const zoneId = detectZone(price);
    const zone = getZone(zoneId);
    const dec = unitDecimal(c);

    let state = 'NEUTRAL';
    if (zone && c > zone.breach) {
      state = 'BREACH';
    } else if (dec > 4.4) {
      // đóng trên .4 -> giữ chân Buy
      state = zone ? 'HOLD BUY' : 'SAFE BUY';
    } else if (dec < 6.6 && dec >= 0) {
      state = 'HOLD SELL';
    }
    // Safe Buy khi rút râu giữ trên .4 ngoài vùng gốc
    if (!zone && dec > 4.4) state = 'SAFE BUY';

    return { zoneId, zone, nearest: nearestBorder(price), state, decimal: +dec.toFixed(2) };
  }

  // ----- Tín hiệu chi tiết (Signal State Dashboard) -----
  function signalState(candle, breachCount) {
    const c = candle.c;
    const dec = unitDecimal(c);
    const closedAbove4 = dec > 4.4 - 1e-9;
    const closedBelow6 = dec < 6.6 + 1e-9;
    // wick rejection tại .6: râu trên chạm/vượt .6 nhưng đóng quay về dưới .6
    const highDec = unitDecimal(candle.h);
    const wickRejectionAt6 = highDec >= 6.6 - 1e-9 && dec < 6.6;
    return {
      closedAbove4,
      closedBelow6,
      wickRejectionAt6,
      twoZoneBreach: trendReversal(breachCount || 0)
    };
  }

  // ----- Hệ thống cảnh báo (mục 16 đặc tả) -----
  // Trả mảng cảnh báo dựa trên giá đóng nến + ngữ cảnh.
  function evaluateAlerts(closePrice, ctx) {
    ctx = ctx || {};
    const alerts = [];
    const push = (code, label, level) => alerts.push({ code, label, level });

    if (closePrice > 26.6) push('SELL_INVALIDATED', 'SELL INVALIDATED', 'danger');
    if (closePrice < 44.4 && ctx.context === 'buy-zone') push('BUY_FAILED', 'BUY FAILED', 'danger');
    if (trendReversal(ctx.breachCount || 0)) push('TREND_REVERSAL', 'TREND REVERSAL', 'danger');
    if (ctx.lostDailyProfit) push('STOP_TRADING', 'STOP TRADING', 'critical');
    if (closePrice > 56.6) push('NO_MORE_SELL', 'NO MORE SELL', 'warning');

    // tín hiệu tích cực
    if (isValidBuy(closePrice) && ctx.wickRejection && ctx.breachSafe) {
      push('SAFE_BUY', 'SAFE BUY CONFIRMED', 'safe');
    }
    return alerts;
  }

  // Đánh giá tổng hợp cho Signal Simulator.
  function evaluateSignal(candle, side, ctx) {
    ctx = ctx || {};
    const c = candle.c;
    const messages = [];
    let verdict = 'INVALID';

    if (side === 'BUY') {
      const okClose = isValidBuy(c);
      const wick = ctx.wickRejection;
      const safe = ctx.breachSafe;
      if (okClose && wick && safe) {
        verdict = 'SAFE BUY CONFIRMED';
        messages.push('Giá đóng trên mức .4 (X4.4).');
        messages.push('Có wick rejection xác nhận.');
        messages.push('Phá .6 an toàn.');
      } else {
        verdict = 'BUY INVALID';
        if (!okClose) messages.push('Giá CHƯA đóng trên X4.4 → không đủ điều kiện Buy.');
        if (!wick) messages.push('Thiếu wick rejection.');
        if (!safe) messages.push('Chưa phá .6 an toàn.');
      }
      if (c < 44.4 && ctx.context === 'buy-zone') messages.push('⚠ Đóng dưới 44.4 → BUY FAILED.');
    } else if (side === 'SELL') {
      const okClose = isValidSell(c);
      const notBreached = !(ctx.breachCount >= 1);
      if (okClose && notBreached) {
        verdict = 'SELL VALID';
        messages.push('Giá giữ dưới mức .6 (X6.6).');
        messages.push('Chưa phá biên.');
      } else {
        verdict = 'SELL INVALIDATED';
        if (!okClose) messages.push('Giá đóng tại/ trên X6.6 → biên trên bị phá.');
        if (!notBreached) messages.push('Đã có breach → ngừng Sell.');
      }
      if (c > 26.6) messages.push('⚠ Đóng trên 26.6 → SELL INVALIDATED.');
      if (c > 56.6) messages.push('⚠ Vượt 56.6 → NO MORE SELL, cắt toàn bộ vị thế Sell.');
    }

    if (trendReversal(ctx.breachCount || 0)) {
      messages.push('⚠ Phá 2 vùng liên tiếp → TREND REVERSAL, cấm cản tàu.');
    }

    return { verdict, messages };
  }

  // ----- Phiên giao dịch (giờ server quy ước, dùng giờ máy) -----
  function currentSession(date) {
    const d = date || new Date();
    const h = d.getHours();
    // Quy ước phổ biến theo giờ VN (UTC+7)
    if (h >= 6 && h < 14) return { id: 'asia', name: 'Phiên Á', note: 'Xác định đỉnh/đáy ngày, tìm vùng tích luỹ.' };
    if (h >= 14 && h < 19) return { id: 'eu', name: 'Phiên Âu', note: 'Thường sideway, quan sát nhịp quét biên.' };
    return { id: 'us', name: 'Phiên Mỹ', note: 'Dễ đảo chiều mạnh & phá vùng quan trọng.' };
  }

  // Cảnh báo cuối tuần / cuối tháng.
  function timeRiskFlags(date) {
    const d = date || new Date();
    const day = d.getDay(); // 0 CN, 6 T7
    const isWeekend = day === 0 || day === 6;
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const isMonthEnd = d.getDate() >= last - 1;
    return { isWeekend, isMonthEnd };
  }

  // ----- Tiện ích lưu trữ -----
  const Store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem('pp369:' + key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('pp369:' + key, JSON.stringify(value)); } catch (e) {}
    },
    remove(key) {
      try { localStorage.removeItem('pp369:' + key); } catch (e) {}
    }
  };

  global.PP369 = {
    ZONES,
    TECH_BORDERS,
    detectZone,
    getZone,
    nearestBorder,
    unitDecimal,
    blockBase,
    relPrice,
    midline44,
    midline66,
    detectZoneFractal,
    getZoneFractal,
    zoneStatusFractal,
    signalStateFractal,
    evaluateAlertsFractal,
    zonesInRange,
    isValidBuy,
    isValidSell,
    trendReversal,
    zoneStatus,
    signalState,
    evaluateAlerts,
    evaluateSignal,
    currentSession,
    timeRiskFlags,
    Store
  };
})(window);
