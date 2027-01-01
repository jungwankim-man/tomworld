/* 글 찾기. 낱말을 모두 가진 글을 찾고, 없으면 하나라도 가진 글을 보여 준다.
   띄어쓰기와 대소문자를 가리지 않는다. 낱말은 주소에 적지 않는다(분석·광고 태그가 주소를 읽는다).
   뒤로 오거나 새로 고칠 때 쓰도록 방문 기록 상태에만 둔다. 넘어온 낱말은 _partials/private_url.html이 꺼내 준다. */
(function () {
  'use strict';
  var input = document.getElementById('searchInput'), list = document.getElementById('searchResults'), info = document.getElementById('searchInfo'), help = document.getElementById('searchHelp');
  if (!input) return;
  var docs = null, timer;
  function flat(s) { return String(s).toLowerCase().replace(/\s+/g, ''); }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function mark(el, text, words) {
    var rx = new RegExp('(' + words.map(esc).join('|') + ')', 'gi');
    text.split(rx).forEach(function (p, i) {
      if (!p) return;
      if (i % 2) { var m = document.createElement('mark'); m.textContent = p; el.appendChild(m); } else el.appendChild(document.createTextNode(p));
    });
  }
  function snippet(d, words) {
    if (words.some(function (w) { return d.d.toLowerCase().indexOf(w) >= 0; })) return d.d;
    for (var i = 0; i < words.length; i++) {
      var at = d.b.toLowerCase().indexOf(words[i]);
      if (at >= 0) return (at > 40 ? '…' : '') + d.b.slice(Math.max(0, at - 40), at + 90) + '…';
    }
    return d.d;
  }
  function score(d, w) {
    return (d._t.indexOf(w) >= 0 ? 12 : 0) + (d._g.indexOf(w) >= 0 ? 6 : 0) + (d._d.indexOf(w) >= 0 ? 4 : 0) + Math.min(4, d._b.split(w).length - 1);
  }
  function run() {
    var q = input.value.trim(); list.textContent = '';
    try { history.replaceState({ tw: { q: q } }, ''); } catch (e) {}
    help.hidden = !!q;
    if (!q) { info.textContent = ''; return; }
    if (!docs) { info.textContent = '글 목록을 읽는 중입니다'; return; }
    var words = q.toLowerCase().split(/\s+/), keys = words.map(flat), any = false;
    var hit = docs.map(function (d) { var s = keys.map(function (w) { return score(d, w); }); return { d: d, all: s.every(Boolean), n: s.reduce(function (a, b) { return a + b; }, 0) }; });
    var out = hit.filter(function (h) { return h.all; });
    if (!out.length) { any = true; out = hit.filter(function (h) { return h.n; }); }
    out.sort(function (a, b) { return b.n - a.n; });
    info.textContent = !out.length ? '‘' + q + '’이(가) 나오는 글이 없습니다. 낱말을 줄이거나 아래에서 골라 보세요.' :
      any && words.length > 1 ? '모두 나오는 글은 없어 하나라도 나오는 글 ' + out.length + '편을 보여 드립니다' : out.length + '편을 찾았습니다';
    help.hidden = !!out.length;
    out.slice(0, 30).forEach(function (h) {
      var li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('strong'), p = document.createElement('span'), m = document.createElement('small');
      a.href = h.d.u; mark(b, h.d.t, words); mark(p, snippet(h.d, words), words); m.textContent = [h.d.c, h.d.y].filter(Boolean).join(' · ');
      a.appendChild(b); a.appendChild(p); a.appendChild(m); li.appendChild(a); list.appendChild(li);
    });
  }
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 120); });
  input.form.addEventListener('submit', function (e) { e.preventDefault(); run(); input.blur(); });
  document.getElementById('searchHelp').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-q]'); if (!b) return; input.value = b.dataset.q; run();
  });
  document.addEventListener('keydown', function (e) {
    var on = document.activeElement, links = Array.prototype.slice.call(list.querySelectorAll('a')), i = links.indexOf(on);
    if (e.key === 'Escape' && (on === input || i >= 0)) { input.value = ''; run(); input.focus(); }
    if (!links.length || (on !== input && i < 0)) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); (links[i + 1] || links[i]).focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? links[i - 1] : input).focus(); }
  });
  var q = (window.twGiven || {}).q; if (q) input.value = q.slice(0, 64); else if (matchMedia('(hover:hover)').matches) input.focus();
  run();
  fetch(input.form.dataset.index).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (l) {
    l.forEach(function (d) { d._t = flat(d.t); d._g = flat(d.g.join(' ')); d._d = flat(d.d); d._b = flat(d.b); }); docs = l; run();
  }).catch(function () { info.textContent = '글 목록을 읽지 못했습니다. 새로 고치거나 전체 글에서 찾아 주세요.'; help.hidden = false; });
})();
