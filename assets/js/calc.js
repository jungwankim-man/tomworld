/* 글 속 계산기 4개. 외부 라이브러리 없음, 서버로 보내는 값 없음.
   위쪽은 화면과 무관한 순수 계산식(node에서 손계산과 대조: _reports 쪽 calc_test.js),
   아래쪽은 화면 연결. 스크립트가 꺼져 있으면 폼은 숨고 표만 보인다. */
(function (root) {
  'use strict';
  var GIB = 1.073741824; // 1GiB = 1.073741824GB
  var Z = { 90: 1.2816, 95: 1.6449, 98: 2.0537, 99: 2.3263 };

  var C = {
    /* 맥 메모리(GiB)에서 GPU가 기본으로 쓸 수 있는 몫(GB) */
    gpuLimit: function (memGib) { return memGib * GIB * (memGib <= 32 ? 2 / 3 : 3 / 4); },
    /* 모델 하나가 차지하는 메모리(GB) = 가중치 + 문맥 */
    modelNeed: function (m, tokens) {
      return m.weight + (m.fixed || 0) / 1000 + m.kvb * Math.min(tokens, m.max) / 1e9;
    },
    /* 직접 입력: 매개변수(십억)와 비트 수 → 가중치 GB. 4·8비트는 묶음 보정값 0.5비트를 더한다 */
    weightFromParams: function (b, bits) { return b * (bits + (bits < 16 ? 0.5 : 0)) / 8; },
    macFit: function (memGib, appsGb, m, tokens) {
      var room = Math.min(C.gpuLimit(memGib), memGib * GIB - appsGb);
      var need = C.modelNeed(m, tokens);
      return { room: room, need: need,
        level: need > room ? 'no' : need > room * 0.85 ? 'tight' : 'ok' };
    },
    /* 부품 인상 영향 */
    priceImpact: function (i) {
      var perUnit = i.price * i.rise / 100 * i.qty;
      var units = i.annual * Math.max(0, 12 - i.stockMonths) / 12;
      var gross = perUnit * units;
      var kept = gross * (1 - i.pass / 100);
      return { perUnit: perUnit, units: units, gross: gross, kept: kept,
        next: perUnit * i.annual * (1 - i.pass / 100),
        margin: i.sell > 0 ? perUnit * (1 - i.pass / 100) / i.sell * 100 : 0 };
    },
    /* PCB 인상 요청 검산: 기준일 비중 × 그 뒤 인상률, 그 사이 올려 준 폭은 나눠서 뺀다 */
    pcbCheck: function (i) {
      var full = i.share * i.rise / 100 + i.oshare * i.orise / 100;
      var fair = ((1 + full / 100) / (1 + i.already / 100) - 1) * 100;
      return { full: full, fair: fair, gap: i.ask - fair };
    },
    /* 재고가 떨어지는 때와 새 주문이 들어올 때까지 비는 기간(주) */
    stockGap: function (i) {
      if (!i.demand) return { out: Infinity, gap: 0, short: 0 };
      var out = i.onhand / i.demand, gap = Math.max(0, i.arrive - out);
      return { out: out, gap: gap, short: gap * i.demand };
    },
    /* 안전 재고와 발주점(주 단위) */
    safetyStock: function (i) {
      var z = Z[i.service];
      var ss = z * Math.sqrt(i.lead * i.sdDemand * i.sdDemand + i.demand * i.demand * i.sdLead * i.sdLead);
      var rop = i.demand * i.lead + ss;
      return { z: z, ss: ss, rop: rop, ssWeeks: i.demand ? ss / i.demand : 0,
        ropWeeks: i.demand ? rop / i.demand : 0, money: ss * i.price };
    }
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = C; return; }

  function num(n, d) { return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
  function wk(n) { n = Math.round(n * 10) / 10; return num(n, n % 1 ? 1 : 0) + '주'; }
  function won(n) {
    n = Math.round(n);
    if (n >= 1e12) return num(n / 1e12, 1) + '조 원';
    if (n >= 1e8) return num(n / 1e8, n >= 1e11 ? 0 : 2) + '억 원';
    if (n >= 1e4) return num(n / 1e4) + '만 원';
    return num(n) + '원';
  }
  function each(list, f) { Array.prototype.forEach.call(list, f); }

  function values(box) {
    var v = {}, warn = '';
    each(box.querySelectorAll('[data-k]'), function (el) {
      if (el.type === 'radio') { if (el.checked) v[el.dataset.k] = parseFloat(el.value); return; }
      var n = parseFloat(el.value), lo = parseFloat(el.min), hi = parseFloat(el.max);
      var name = (box.querySelector('label[for="' + el.id + '"]') || {}).textContent || '', was = n;
      if (isNaN(n)) n = Math.max(0, isNaN(lo) ? 0 : lo);
      if (!isNaN(lo) && n < lo) n = lo;
      if (!isNaN(hi) && n > hi) n = hi;
      var bad = was !== n; el.setAttribute('aria-invalid', bad);
      if (bad && !warn) warn = '‘' + name + '’ 칸은 ' + (isNaN(was) ? '비어 있거나 숫자가 아니어서' : num(lo) + '에서 ' + num(hi) + ' 사이만 넣을 수 있어') + ' ' + num(n) + '(으)로 계산했습니다';
      v[el.dataset.k] = n;
    });
    each(box.querySelectorAll('output[data-for]'), function (o) {
      var n = v[o.dataset.for]; o.textContent = num(n, n % 1 ? 1 : 0) + (o.dataset.unit || '');
    });
    var w = box.querySelector('.calc-warn'); if (w) { w.textContent = warn; w.hidden = !warn; }
    return v;
  }
  function set(box, key, text) { var el = box.querySelector('[data-out="' + key + '"]'); if (el) el.textContent = text; }

  var LABEL = { ok: '돌아감', tight: '빠듯함', no: '안 됨' };
  var draw = {
    mac: function (box, v) {
      var models = JSON.parse(box.querySelector('script[type="application/json"]').textContent).slice();
      if (v.params > 0) {
        models.push({ name: '직접 입력 ' + num(v.params, v.params % 1 ? 1 : 0) + 'B', quant: v.bits + '비트, 문맥 몫 뺌',
          weight: C.weightFromParams(v.params, v.bits), kvb: 0, fixed: 0, max: Infinity });
      }
      var body = box.querySelector('[data-out="rows"]'), best = null, cnt = 0, room = 0;
      body.textContent = '';
      models.forEach(function (m) {
        var r = C.macFit(v.mem, v.apps, m, v.ctx); room = r.room;
        if (r.level !== 'no') { cnt++; if (!best || r.need > best.need) best = { name: m.name, need: r.need }; }
        var li = document.createElement('li'); li.className = 'calc-row is-' + r.level;
        var over = v.ctx > m.max ? ' · 문맥 한도 ' + num(m.max) + '토큰' : '';
        [['calc-row-name', m.name], ['calc-row-note', m.quant + over], ['calc-row-need', num(r.need, 1) + 'GB'], ['calc-row-tag', LABEL[r.level]]]
          .forEach(function (p) { var s = document.createElement('span'); s.className = p[0]; s.textContent = p[1]; li.appendChild(s); });
        body.appendChild(li);
      });
      set(box, 'main', best ? '가장 큰 후보는 ' + best.name : '이 조건으로는 어렵습니다');
      set(box, 'sub', '모델에 쓸 수 있는 메모리 ' + num(Math.max(0, room), 1) + 'GB, ' + models.length + '개 중 ' + cnt + '개가 들어갑니다');
    },
    price: function (box, v) {
      var r = C.priceImpact(v);
      set(box, 'main', v.price > 0 && v.qty > 0 && v.annual > 0 ? '우리 회사에 남는 부담 ' + won(r.kept) : '단가, 개수, 생산량을 넣어 주세요');
      set(box, 'sub', '첫 12개월, 재고 ' + num(v.stockMonths, v.stockMonths % 1 ? 1 : 0) + '개월과 전가 ' + num(v.pass) + '% 반영');
      set(box, 'perUnit', won(r.perUnit)); set(box, 'gross', won(r.gross));
      set(box, 'next', won(r.next)); set(box, 'margin', v.sell > 0 ? num(r.margin, 2) + '%p' : '판매가 입력 필요');
    },
    pcb: function (box, v) {
      var r = C.pcbCheck(v), bad = v.share + v.oshare > 100;
      set(box, 'main', bad ? '두 몫의 합이 100%를 넘습니다' : r.fair <= 0 ? '이미 다 올려 주었습니다' : '자료로 설명되는 폭은 ' + num(r.fair, 1) + '%');
      set(box, 'sub', bad ? '기준일의 비중을 다시 확인해 주세요' : r.gap > 0.05 ? '요청 ' + num(v.ask, v.ask % 1 ? 1 : 0) + '% 가운데 ' + num(r.fair > 0 ? r.gap : v.ask, 1) + '%포인트는 설명을 더 받아야 합니다' : '요청한 폭이 이 자료로 설명됩니다');
    },
    stock: function (box, v) {
      var r = C.safetyStock(v), g = C.stockGap(v);
      set(box, 'gap', !v.demand ? '일주일에 쓰는 양을 넣어 주세요' : g.gap > 0 ? wk(g.gap) + '가 비고, ' + num(Math.ceil(g.short)) + '개가 모자랍니다' : '비는 기간이 없습니다');
      set(box, 'gapSub', !v.demand ? '' : '지금 재고는 ' + wk(g.out) + ' 뒤에 떨어집니다' + (g.gap > 0 ? '' : ', 새 주문이 그 전에 들어옵니다'));
      set(box, 'main', !v.demand ? '일주일에 쓰는 양이 있어야 계산합니다' : '안전 재고 ' + num(Math.ceil(r.ss)) + '개, ' + num(r.ssWeeks, 1) + '주 치');
      set(box, 'sub', !v.demand ? '' : '재고와 미입고 발주를 합쳐 ' + num(Math.ceil(r.rop)) + '개(' + num(r.ropWeeks, 1) + '주 치) 아래로 내려가면 다시 발주');
      set(box, 'money', v.demand ? won(r.money) : '-'); set(box, 'pipe', num(v.demand * v.lead) + '개');
    }
  };

  function start() {
    each(document.querySelectorAll('.calc[data-calc]'), function (box) {
      var f = draw[box.dataset.calc]; if (!f) return;
      var kind = box.dataset.calc, live = box.querySelector('.calc-live'), res = box.querySelector('.calc-result');
      var run = function () { f(box, values(box)); };
      live.hidden = false;
      var warn = document.createElement('p'); warn.className = 'calc-warn'; warn.hidden = true; warn.setAttribute('role', 'alert'); res.parentNode.insertBefore(warn, res);
      /* 공유 주소에 담긴 조건(#stock=onhand:12000,demand:1000)이 있으면 그대로 채운다. 꺼내고 지우는 일은 _partials/private_url.html */
      var given = (window.twGiven || {})[kind] || '';
      given.split(',').forEach(function (p) {
        var k = p.split(':'), n = parseFloat(k[1]); if (isNaN(n)) return;
        each(box.querySelectorAll('[data-k]'), function (el) { if (el.dataset.k !== k[0]) return; if (el.type === 'radio') el.checked = el.checked || parseFloat(el.value) === n; else el.value = n; });
      });
      var b = document.createElement('button'); b.type = 'button'; b.className = 'calc-share'; b.textContent = '이 조건과 결과 공유';
      b.addEventListener('click', function () {
        var v = values(box), q = Object.keys(v).map(function (k) { return k + ':' + v[k]; }).join(',');
        var text = Array.prototype.map.call(box.querySelectorAll('.calc-result strong'), function (e) { return e.textContent; }).join(' / ');
        var url = location.origin + location.pathname + '#' + kind + '=' + q, old = b.textContent;
        var say = function (t) { b.textContent = t; setTimeout(function () { b.textContent = old; }, 2000); };
        if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ title: text, text: text, url: url }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text + '\n' + url).then(function () { say('복사했습니다'); }, function () { say('복사하지 못했습니다'); });
      });
      live.appendChild(b);
      box.addEventListener('input', run); box.addEventListener('change', run);
      run(); if (given) box.scrollIntoView();
    });
    each(document.querySelectorAll('.yt-lite'), function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        var i = document.createElement('iframe');
        i.src = 'https://www.youtube-nocookie.com/embed/' + b.dataset.id + '?autoplay=1&rel=0';
        i.title = b.dataset.title; i.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        i.allowFullscreen = true; i.referrerPolicy = 'strict-origin-when-cross-origin';
        var w = document.createElement('div'); w.className = 'yt-frame'; w.appendChild(i);
        b.replaceWith(w); i.focus();
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(this);
