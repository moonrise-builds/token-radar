// Token Radar (radar-2) dashboard. Reads window.RADAR (written beside dashboard/ by main.ts) and
// renders: the ranked board with search / category / chain / set / TVL filters and sorting, a
// per-protocol detail view with the model's full factor breakdown and farm plan, and the live-token
// reference table the multiples were calibrated from. No network: every byte shown is in data.js.
// Views are addressable for screenshots and sharing: ?detail=<slug>, ?category=<name>, ?set=early.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var params = new URLSearchParams(location.search);

  var state = {
    q: params.get('q') || '',
    category: params.get('category') || 'all',
    chain: params.get('chain') || 'all',
    set: params.get('set') || 'all',
    mintvl: Number(params.get('mintvl') || 0),
    sort: params.get('sort') || 'implied',
    detail: params.get('detail') || null,
    shown: 60,
  };

  function money(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n;
  }
  function pct(n) {
    if (n === null || n === undefined) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(html) {
    var d = document.createElement('div');
    d.innerHTML = html;
    return d;
  }

  var categories = [];
  var chains = [];
  DATA.rows.forEach(function (r) {
    if (r.category && categories.indexOf(r.category) < 0) categories.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  categories.sort();
  chains.sort();

  function filtered() {
    var rows = DATA.rows.filter(function (r) {
      if (state.set === 'watchlist' && !r.watchlist) return false;
      if (state.set === 'early' && r.watchlist) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (state.mintvl && r.tvl_usd < state.mintvl) return false;
      if (state.q) {
        var q = state.q.toLowerCase();
        if (r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0) return false;
      }
      return true;
    });
    var key = {
      implied: function (r) { return r.implied_value_usd; },
      tvl: function (r) { return r.tvl_usd; },
      change: function (r) { return r.change_7d === null ? -1e9 : r.change_7d; },
      age: function (r) { return r.age_days === null ? -1 : r.age_days; },
      ratio: function (r) { return r.tvl_usd ? r.implied_value_usd / r.tvl_usd : 0; },
    }[state.sort];
    rows.sort(function (a, b) { return key(b) - key(a) || a.rank - b.rank; });
    return rows;
  }

  function header() {
    var totalImplied = DATA.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    var totalTvl = DATA.rows.reduce(function (s, r) { return s + r.tvl_usd; }, 0);
    return (
      '<h1>Token <span class="radar">Radar</span></h1>' +
      '<p class="tagline">Pre-token protocols ranked by the value a token would carry if each protocol\u2019s record stayed as it is. ' +
      'Every value is this entry\u2019s own model claim, calibrated from the snapshot\u2019s live tokens \u2014 it is not a prediction that a token will launch.</p>' +
      '<p class="meta">Snapshot as of ' + esc(DATA.as_of) + ' \u00b7 ' + esc(DATA.source) + ' \u00b7 Model ' + esc(DATA.model_version) + '</p>' +
      '<div class="stats">' +
      '<div class="stat"><div class="v">' + DATA.board_size + '</div><div class="k">Protocols ranked</div></div>' +
      '<div class="stat"><div class="v">' + DATA.watchlist_size + '</div><div class="k">Watchlist (floor)</div></div>' +
      '<div class="stat"><div class="v">' + DATA.early_size + '</div><div class="k">Early finds below $50M</div></div>' +
      '<div class="stat"><div class="v">' + money(totalTvl) + '</div><div class="k">TVL covered</div></div>' +
      '<div class="stat"><div class="v">' + money(totalImplied) + '</div><div class="k">Implied value, total</div></div>' +
      '<div class="stat"><div class="v">' + DATA.global_multiple.toFixed(2) + '\u00d7</div><div class="k">Live median mcap / TVL</div></div>' +
      '</div>'
    );
  }

  function modelPanel() {
    var chips = DATA.category_multiples.slice(0, 14).map(function (c) {
      return '<span class="chip">' + esc(c.category) + ' <b>' + c.multiple.toFixed(2) + '\u00d7</b> (' + c.peers + ' peers)</span>';
    }).join('');
    return (
      '<section class="panel"><h2 style="margin-top:0">How the score works \u2014 model ' + esc(DATA.model_version) + '</h2>' +
      '<div class="formula">implied = TVL \u00d7 category multiple \u00d7 momentum \u00d7 maturity \u00d7 breadth</div>' +
      '<p><b>Category multiple</b> is the median market-cap / TVL of the snapshot\u2019s own live-token protocols in the same category ' +
      '(at least 3 peers, otherwise the global live median), clamped to 0.04\u00d7\u20131.25\u00d7. A pre-token protocol is priced like the tokens its category actually produced.</p>' +
      '<p><b>Momentum</b> = 1 + clamp(7-day TVL change, \u221260%, +120%) \u00d7 0.5. <b>Maturity</b> = 0.6 + min(age, 3 years)/3 years \u00d7 0.4. ' +
      '<b>Breadth</b> = 1 + 2% per extra chain, up to +20%. Click any row for its full breakdown and farm plan.</p>' +
      '<div class="chips">' + chips + '</div></section>'
    );
  }

  function controls() {
    function opts(list, cur, allLabel) {
      var s = '<option value="all">' + allLabel + '</option>';
      list.forEach(function (v) { s += '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>'; });
      return s;
    }
    return (
      '<div class="controls">' +
      '<label>Search<input type="search" id="f-q" value="' + esc(state.q) + '" placeholder="Name or slug"></label>' +
      '<label>Category<select id="f-cat">' + opts(categories, state.category, 'All categories') + '</select></label>' +
      '<label>Chain<select id="f-chain">' + opts(chains, state.chain, 'All chains') + '</select></label>' +
      '<label>Set<select id="f-set">' +
      '<option value="all"' + (state.set === 'all' ? ' selected' : '') + '>Whole board</option>' +
      '<option value="watchlist"' + (state.set === 'watchlist' ? ' selected' : '') + '>Watchlist only</option>' +
      '<option value="early"' + (state.set === 'early' ? ' selected' : '') + '>Early finds only</option></select></label>' +
      '<label>Min TVL<select id="f-tvl">' +
      '<option value="0"' + (state.mintvl === 0 ? ' selected' : '') + '>Any</option>' +
      '<option value="25000000"' + (state.mintvl === 25000000 ? ' selected' : '') + '>$25M</option>' +
      '<option value="100000000"' + (state.mintvl === 100000000 ? ' selected' : '') + '>$100M</option>' +
      '<option value="500000000"' + (state.mintvl === 500000000 ? ' selected' : '') + '>$500M</option></select></label>' +
      '<label>Sort by<select id="f-sort">' +
      '<option value="implied"' + (state.sort === 'implied' ? ' selected' : '') + '>Implied value</option>' +
      '<option value="tvl"' + (state.sort === 'tvl' ? ' selected' : '') + '>TVL</option>' +
      '<option value="ratio"' + (state.sort === 'ratio' ? ' selected' : '') + '>Implied / TVL</option>' +
      '<option value="change"' + (state.sort === 'change' ? ' selected' : '') + '>7d change</option>' +
      '<option value="age"' + (state.sort === 'age' ? ' selected' : '') + '>Age</option></select></label>' +
      '</div>'
    );
  }

  function boardTable(rows) {
    var show = rows.slice(0, state.shown);
    var body = show.map(function (r) {
      var ch = r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '');
      return (
        '<tr data-slug="' + esc(r.slug) + '"><td class="rank">' + r.rank + '</td>' +
        '<td><span class="name">' + esc(r.name) + '</span>' +
        (r.watchlist ? '<span class="badge watch">Watchlist</span>' : '<span class="badge early">Early</span>') +
        '<div class="sub">' + esc(r.slug) + '</div></td>' +
        '<td class="hide">' + esc(r.category || '—') + '</td>' +
        '<td class="hide">' + esc(ch || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(r.change_7d) + '</td>' +
        '<td class="num implied">' + money(r.implied_value_usd) + '</td>' +
        '<td class="num hide">' + (r.tvl_usd ? (r.implied_value_usd / r.tvl_usd).toFixed(2) + '\u00d7' : '—') + '</td></tr>'
      );
    }).join('');
    var more = rows.length > state.shown ? '<button class="more" id="more">Show more (' + (rows.length - state.shown) + ' hidden)</button>' : '';
    return (
      '<div id="boardwrap"><p class="count">' + rows.length + ' protocol' + (rows.length === 1 ? '' : 's') + ' shown \u00b7 click a row for its breakdown and farm plan</p>' +
      '<table><thead><tr><th>#</th><th>Protocol</th><th class="hide">Category</th><th class="hide">Chains</th>' +
      '<th class="num">TVL</th><th class="num">7d</th><th class="num">Implied value</th><th class="num hide">Impl / TVL</th></tr></thead>' +
      '<tbody>' + body + '</tbody></table>' + more + '</div>'
    );
  }

  function liveTable() {
    var body = DATA.live.map(function (r) {
      return (
        '<tr><td><span class="name">' + esc(r.name) + '</span><div class="sub">' + esc(r.slug) + '</div></td>' +
        '<td class="hide">' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + money(r.mcap_usd) + '</td>' +
        '<td class="num hide">' + (r.tvl_usd && r.mcap_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) + '\u00d7' : '—') + '</td>' +
        '<td class="num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(r.change_7d) + '</td></tr>'
      );
    }).join('');
    return (
      '<h2>Live tokens \u2014 the calibration set</h2>' +
      '<p class="tagline">These protocols already trade. The radar never ranks them; their real market-cap / TVL ratios are what price the pre-token board above.</p>' +
      '<table><thead><tr><th>Protocol</th><th class="hide">Category</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num hide">Mcap / TVL</th><th class="num">7d</th></tr></thead>' +
      '<tbody>' + body + '</tbody></table>'
    );
  }

  function factor(label, value, widthPct, note) {
    return (
      '<div class="factor"><div class="row"><span>' + label + '</span><span class="fv">' + value + '</span></div>' +
      '<div class="bar"><i style="width:' + Math.max(3, Math.min(100, widthPct)) + '%"></i></div>' +
      '<div class="sub">' + note + '</div></div>'
    );
  }

  function detail(r) {
    var steps = r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    return (
      '<button class="back" id="back">\u2190 Back to the board</button>' +
      '<div class="detail-head"><h1 style="margin:0">' + esc(r.name) + '</h1>' +
      (r.watchlist ? '<span class="badge watch">Watchlist</span>' : '<span class="badge early">Early find</span>') +
      '<span class="big">' + money(r.implied_value_usd) + '</span><span class="sub">implied token value \u00b7 rank #' + r.rank + ' of ' + DATA.board_size + '</span></div>' +
      '<div class="grid">' +
      '<section class="panel" style="margin-top:0"><h2 style="margin-top:0">Score breakdown</h2>' +
      factor('Category multiple', r.category_multiple.toFixed(2) + '\u00d7', r.category_multiple / 1.25 * 100,
        r.peer_count > 0 ? 'Median of ' + r.peer_count + ' live ' + esc(r.category || '') + ' peers' : 'Global live median (too few category peers)') +
      factor('Momentum', r.growth_multiplier.toFixed(2) + '\u00d7', (r.growth_multiplier - 0.7) / 0.9 * 100,
        '7-day TVL change ' + pct(r.change_7d) + ', clamped and halved') +
      factor('Maturity', r.maturity_multiplier.toFixed(2) + '\u00d7', (r.maturity_multiplier - 0.6) / 0.4 * 100,
        r.age_days === null ? 'Listing date unknown; counted as 365 days' : 'Tracked for ' + r.age_days + ' days') +
      factor('Breadth', r.breadth_multiplier.toFixed(2) + '\u00d7', (r.breadth_multiplier - 1) / 0.2 * 100,
        'Live on ' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ': ' + esc(r.chains.join(', '))) +
      '<p class="sub">' + money(r.tvl_usd) + ' TVL \u00d7 ' + r.category_multiple.toFixed(2) + ' \u00d7 ' + r.growth_multiplier.toFixed(2) +
      ' \u00d7 ' + r.maturity_multiplier.toFixed(2) + ' \u00d7 ' + r.breadth_multiplier.toFixed(2) + ' = ' + money(r.implied_value_usd) + ' implied.</p></section>' +
      '<section class="panel" style="margin-top:0"><h2 style="margin-top:0">The record</h2><dl class="kv">' +
      '<dt>Category</dt><dd>' + esc(r.category || '—') + '</dd>' +
      '<dt>TVL</dt><dd>' + money(r.tvl_usd) + '</dd>' +
      '<dt>7-day change</dt><dd>' + pct(r.change_7d) + '</dd>' +
      '<dt>Implied / TVL</dt><dd>' + (r.tvl_usd ? (r.implied_value_usd / r.tvl_usd).toFixed(2) + '\u00d7' : '—') + '</dd>' +
      '<dt>Tracked since</dt><dd>' + esc(r.listed_at || 'unknown') + (r.age_days === null ? '' : ' (' + r.age_days + ' days)') + '</dd>' +
      '<dt>Token status</dt><dd>Records no token in this snapshot</dd>' +
      '<dt>Chains</dt><dd>' + esc(r.chains.join(', ') || '—') + '</dd></dl></section>' +
      '</div>' +
      '<section class="panel"><h2 style="margin-top:0">Farm plan</h2>' +
      '<p class="sub">What to do before a launch, in order. Costs and times are the plan\u2019s own estimates; never pay anyone to \u201cclaim\u201d for you.</p>' +
      '<ol class="farm">' + steps + '</ol></section>'
    );
  }

  function render() {
    app.setAttribute('aria-busy', 'false');
    if (state.detail) {
      var row = null;
      DATA.rows.forEach(function (r) { if (r.slug === state.detail) row = r; });
      if (row) {
        app.innerHTML = header() + detail(row);
        document.getElementById('back').addEventListener('click', function () { state.detail = null; render(); window.scrollTo(0, 0); });
        return;
      }
      state.detail = null;
    }
    var rows = filtered();
    app.innerHTML = header() + modelPanel() + controls() + boardTable(rows) + liveTable() +
      '<footer>Built from one frozen DefiLlama snapshot (' + esc(DATA.as_of) + '). Implied values are this entry\u2019s model claims, not make.fun\u2019s and not financial advice. A protocol listed here records no token in the snapshot; that is not proof none exists.</footer>';
    var q = document.getElementById('f-q');
    q.addEventListener('input', function () { state.q = q.value; state.shown = 60; refreshTable(); });
    document.getElementById('f-cat').addEventListener('change', function (e) { state.category = e.target.value; state.shown = 60; refreshTable(); });
    document.getElementById('f-chain').addEventListener('change', function (e) { state.chain = e.target.value; state.shown = 60; refreshTable(); });
    document.getElementById('f-set').addEventListener('change', function (e) { state.set = e.target.value; state.shown = 60; refreshTable(); });
    document.getElementById('f-tvl').addEventListener('change', function (e) { state.mintvl = Number(e.target.value); state.shown = 60; refreshTable(); });
    document.getElementById('f-sort').addEventListener('change', function (e) { state.sort = e.target.value; refreshTable(); });
    bindRows();
  }

  function refreshTable() {
    var rows = filtered();
    var holder = document.getElementById('boardwrap');
    var wrap = el(boardTable(rows));
    holder.replaceWith(wrap.firstChild);
    bindRows();
  }

  function bindRows() {
    var more = document.getElementById('more');
    if (more) more.addEventListener('click', function () { state.shown += 100; refreshTable(); });
    Array.prototype.forEach.call(document.querySelectorAll('tbody tr[data-slug]'), function (tr) {
      tr.addEventListener('click', function () { state.detail = tr.getAttribute('data-slug'); render(); window.scrollTo(0, 0); });
    });
  }

  render();
})();
