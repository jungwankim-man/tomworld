/* 퀴즈, 점검표, 아무 글이나 뽑기, 공유 단추. 외부 라이브러리 없음, 밖으로 보내는 값 없음. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function copy(text, btn) {
    var old = btn.textContent, done = function (ok) { btn.textContent = ok ? '복사했습니다' : '주소창에서 복사해 주세요'; setTimeout(function () { btn.textContent = old; }, 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    else { var t = el('textarea'); t.value = text; document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); done(ok); }
  }
  /* 휴대폰은 공유 창(카카오톡·문자), 없으면 복사 */
  function share(title, url, btn) {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ title: title, text: title, url: url }).catch(function () {});
    else copy(title + '\n' + url, btn);
  }
  window.tomworld = { share: share, copy: copy };

  $$('[data-share]').forEach(function (b) { b.hidden = false; b.addEventListener('click', function () { share(b.dataset.title, b.dataset.share, b); }); });
  $$('[data-copy]').forEach(function (b) { b.hidden = false; b.addEventListener('click', function () { copy(b.dataset.copy, b); }); });

  /* 아무 글이나 뽑기: 한 바퀴 돌 때까지 같은 글이 나오지 않는다 */
  $$('.pick').forEach(function (box) {
    var all = JSON.parse($('script', box).textContent), bag = [], out = $('.pick-out', box), act = $('.pick-act', box), btn = $('[data-pick]', box);
    var go = el('a', 'btn btn-main', '이 글 읽기');
    btn.setAttribute('role', 'button');
    btn.addEventListener('click', function (e) {
      e.preventDefault(); if (!bag.length) bag = shuffle(all); var p = bag.pop();
      out.textContent = ''; out.appendChild(el('small', '', p.c)); out.appendChild(el('strong', '', p.t)); out.appendChild(el('span', '', p.d.replace(/\.?$/, '.')));
      go.href = p.u; if (!go.parentNode) act.insertBefore(go, btn); btn.textContent = '다시 뽑기'; btn.className = 'btn';
    });
    btn.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); btn.click(); } });
  });

  /* 문제 하나 그리기: 고르면 답과 까닭, 글로 가는 길이 나온다 */
  function ask(box, item, head, next) {
    box.textContent = '';
    if (head) box.appendChild(el('p', 'quiz-no', head));
    var h = el('p', 'quiz-q', item.q), list = el('div', 'quiz-c'), res = el('div', 'quiz-say'); h.tabIndex = -1; res.setAttribute('role', 'status');
    box.appendChild(h); box.appendChild(list); box.appendChild(res);
    item.c.forEach(function (c, i) {
      var b = el('button', '', c); b.type = 'button'; list.appendChild(b);
      b.addEventListener('click', function () {
        var right = i === item.a;
        $$('button', list).forEach(function (x, k) { x.disabled = true; if (k === item.a) x.classList.add('is-right'); else if (x === b) x.classList.add('is-wrong'); });
        res.appendChild(el('strong', '', right ? '맞혔습니다' : '정답은 ‘' + item.c[item.a] + '’')); res.appendChild(el('p', '', item.say));
        var row = el('div', 'act-row'), a = el('a', 'btn', '글에서 확인하기'); a.href = item.u; if (!next.stay) { a.target = '_blank'; a.rel = 'noopener'; a.textContent += ' ↗'; }
        row.appendChild(a); next(right, row); res.appendChild(row);
      });
    });
    return h;
  }
  var qd = $('#quiz-data'), quiz = qd ? JSON.parse(qd.textContent) : [];
  $$('[data-quiz]').forEach(function (box) {
    box.hidden = false; var n = 5, set, at, ok, missed;
    function begin() { set = shuffle(quiz).slice(0, n); at = ok = 0; missed = []; step(false); }
    function step(focus) {
      var h = ask(box, set[at], (at + 1) + ' / ' + n, function (right, row) {
        if (right) ok++; else missed.push(set[at]);
        var b = el('button', 'btn btn-main', ++at < n ? '다음 문제' : '결과 보기'); b.type = 'button'; b.addEventListener('click', function () { at < n ? step(true) : end(); }); row.insertBefore(b, row.firstChild);
      });
      if (focus) h.focus();
    }
    function end() {
      box.textContent = ''; var h = el('p', 'quiz-q', n + '문제 가운데 ' + ok + '개를 맞혔습니다'); h.tabIndex = -1; box.appendChild(h);
      box.appendChild(el('p', 'quiz-end', ok === n ? '다 맞혔습니다. 아직 안 나온 문제가 ' + (quiz.length - n) + '개 더 있습니다.' : '틀린 문제의 글을 모았습니다.'));
      var l = el('ul', 'quiz-miss'); missed.forEach(function (m) { var li = el('li'), a = el('a', '', m.t); a.href = m.u; li.appendChild(a); l.appendChild(li); }); box.appendChild(l);
      var row = el('div', 'act-row'), again = el('button', 'btn btn-main', '새 문제 풀기'), s = el('button', 'btn', '친구에게 내기'); again.type = s.type = 'button';
      again.addEventListener('click', function () { begin(); $('.quiz-q', box).focus(); }); s.addEventListener('click', function () { share('저는 ' + n + '문제 중 ' + ok + '개 맞혔습니다. 몇 개나 맞히실까요?', box.dataset.url, s); });
      row.appendChild(again); row.appendChild(s); box.appendChild(row); h.focus();
    }
    begin();
  });
  /* 첫 화면 한 문제: 날짜마다 바뀐다 */
  $$('[data-quiz-one]').forEach(function (box) {
    var d = new Date(), i = Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5) % quiz.length, body = $('.quiz-body', box);
    var next = function (right, row) { var a = el('a', 'btn btn-main', '다섯 문제 더 풀기'); a.href = box.dataset.more; row.insertBefore(a, row.firstChild); }; next.stay = true;
    ask(body, quiz[i], '', next);
  });

  /* 점검표 */
  $$('[data-checkup]').forEach(function (f) {
    var sets = $$('fieldset', f), head = $('[data-out=head]', f), todo = $('[data-out=todo]', f), act = $('[data-out=act]', f);
    var q = new URLSearchParams(location.search).get('a') || '', s = el('button', 'btn btn-main', '결과 공유'), r = el('button', 'btn', '처음부터'); s.type = r.type = 'button'; act.appendChild(s); act.appendChild(r);
    if (new RegExp('^[01]{' + sets.length + '}$').test(q)) sets.forEach(function (x, i) { $('input[value="' + q[i] + '"]', x).checked = true; });
    function answers() { return sets.map(function (x) { var c = $('input:checked', x); return c ? c.value : ''; }); }
    function run() {
      var a = answers(), n = a.filter(Boolean).length, yes = a.filter(function (v) { return v === '1'; }).length, all = n === sets.length;
      head.textContent = !all ? n + '/' + sets.length + ' 답했습니다' : yes === n ? '열 가지를 모두 챙기고 있습니다' : '열 가지 중 ' + yes + '가지를 챙기고 있습니다. 먼저 할 일은';
      todo.textContent = ''; act.hidden = !all;
      if (all) sets.filter(function (x, i) { return a[i] === '0'; }).slice(0, 3).forEach(function (x) { var li = el('li'), k = el('a', '', x.dataset.do); k.href = x.dataset.to; li.appendChild(k); todo.appendChild(li); });
    }
    f.addEventListener('change', run); f.addEventListener('submit', function (e) { e.preventDefault(); });
    r.addEventListener('click', function () { f.reset(); run(); history.replaceState(null, '', location.pathname); sets[0].scrollIntoView({ block: 'center' }); $('input', sets[0]).focus(); });
    s.addEventListener('click', function () { share('부품 결품·단종 점검 결과: ' + head.textContent.replace(/\. 먼저 할 일은$/, ''), f.dataset.url + '?a=' + answers().join(''), s); });
    run();
  });
})();
