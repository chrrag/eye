(function () {
  'use strict';

  var Opt = window.Optotypes;
  var Plates = window.Plates;

  // ---------- helpers ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(set, n) {
    var out = [], last = null;
    for (var i = 0; i < n; i++) {
      var c, guard = 0;
      do { c = set[Math.floor(Math.random() * set.length)]; guard++; }
      while (guard < 50 && (c === last || (n <= set.length && out.indexOf(c) >= 0)));
      out.push(c); last = c;
    }
    return out;
  }

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('eye.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('eye.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  // ---------- settings ----------
  var DEFAULTS = { ppmm: null, distance: 3, units: 'ft', mirror: false, invert: false, labels: true };
  var S = Object.assign({}, DEFAULTS, store.get('settings', {}));
  function save() { store.set('settings', S); }
  function guessPpmm() {
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return coarse ? 6.2 : 96 / 25.4;
  }
  // Browser zoom changes how many CSS pixels make a millimetre; devicePixelRatio
  // tracks that, so scale the calibration by it to keep letters the same
  // physical size (and the same letters on each line) at any zoom level.
  function dpr() { return window.devicePixelRatio || 1; }
  function ppmm() { return S.ppmm ? S.ppmm * (S.calDpr || dpr()) / dpr() : guessPpmm(); }

  // ---------- optics ----------
  // Letter height for a given minimum angle of resolution (MAR, arcmin) at distance d (m):
  // the whole letter subtends 5 x MAR arcmin.
  function letterMm(mar, distM) { return 2 * distM * 1000 * Math.tan((5 * mar / 60) * Math.PI / 180 / 2); }
  // In-app zoom (1 = calibrated true size). Not saved, so each visit starts true to size.
  var Z = 1;
  function zoomTag() { return Z === 1 ? '' : ' ×' + (Math.round(Z * 100) / 100); }
  function letterPx(mar, distM) { return letterMm(mar, distM == null ? S.distance : distM) * ppmm() * Z; }
  function acuity(mar) {
    return S.units === 'm' ? metric(mar) : feet(mar);
  }
  function logmar(mar) { var l = Math.log10(mar); return (Math.abs(l) < 0.005 ? 0 : l).toFixed(1); }
  // Conventional chart denominators (e.g. logMAR 0.9 is printed 20/160, not 20/159).
  var FT = [400, 320, 250, 200, 160, 125, 100, 80, 70, 63, 50, 40, 32, 30, 25, 20, 16, 15, 13, 12.5, 10];
  var MT = [120, 96, 75, 60, 48, 38, 30, 24, 21, 19, 15, 12, 9.5, 9, 7.5, 6, 4.8, 4.5, 3.8, 3];
  function nice(v, list) { for (var i = 0; i < list.length; i++) if (Math.abs(list[i] - v) / v < 0.02) return list[i]; return v >= 10 ? Math.round(v) : Math.round(v * 10) / 10; }
  function feet(mar) { return '20/' + nice(20 * mar, FT); }
  function metric(mar) { return '6/' + nice(6 * mar, MT); }
  function decimal(mar) { var d = 1 / mar; return d >= 1 ? d.toFixed(1) : d.toFixed(2); }
  // All notations for one size: Snellen feet, Snellen metric, decimal, logMAR.
  function notations(mar) { return feet(mar) + ' · ' + metric(mar) + ' · decimal ' + decimal(mar) + ' · logMAR ' + logmar(mar); }
  function otherNotations(mar) { return (S.units === 'm' ? feet(mar) : metric(mar)) + ' · ' + decimal(mar) + ' · ' + logmar(mar); }
  function fmtDist(m) {
    var ft = m * 3.28084;
    return (Math.round(m * 100) / 100) + ' m (' + (ft >= 10 ? Math.round(ft) : Math.round(ft * 10) / 10) + ' ft)';
  }
  function srgbEncode(L) { return L <= 0.0031308 ? 12.92 * L : 1.055 * Math.pow(L, 1 / 2.4) - 0.055; }
  function srgbDecode(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }

  // Snellen lines (feet denominators) and letters, line for line as printed on
  // the Snellen eye chart the user picked (Johnson City Eye Clinic, 10 ft):
  // nine lines from 20/200 to 20/20.
  var SNELLEN = [[200, 'E'], [100, 'FP'], [80, 'TOZ'], [63, 'LPED'], [50, 'PECFD'], [40, 'EDFCZP'], [32, 'FELOPZD'],
    [25, 'DEFPOTEC'], [20, 'LEFODPCT']]
    .map(function (p) { return { mar: p[0] / 20, n: p[1].length, classic: p[1].split('') }; });
  // Lines and letters of the "Snellen Eye Chart, 20 feet, A4" printout (Sloan-style
  // sans-serif letters): eight lines from 20/200 to 20/20.
  var SNELLEN_A4 = [[200, 'N'], [100, 'RD'], [70, 'HZO'], [50, 'SNCV'], [40, 'KDRHO'], [30, 'ZOVSCN'], [25, 'DHKNVRS'],
    [20, 'OZCHVSDK']]
    .map(function (p) { return { mar: p[0] / 20, n: p[1].length, classic: p[1].split('') }; });
  // Dr Klos's wall chart ("based on a visual angle of one minute"): the classic
  // eleven lines 20/200 to 20/10 in serif letters, with a green bar under
  // 20/30 and a red bar under 20/20.
  var SNELLEN_KLOS = [[200, 'E'], [100, 'FP'], [70, 'TOZ'], [50, 'LPED'], [40, 'PECFD'], [30, 'EDFCZP', 'green'],
    [25, 'FELOPZD'], [20, 'DEFPOTEC', 'red'], [15, 'LEFODPCT'], [13, 'FDPLTCEO'], [10, 'PEZOLCFTD']]
    .map(function (p) { return { mar: p[0] / 20, n: p[1].length, classic: p[1].split(''), bar: p[2] }; });
  // ETDRS / ISO 8596 progression: logMAR 1.0 down to -0.3 in 0.1 steps, 5 optotypes per line.
  var LOGMAR = [];
  for (var lm = 10; lm >= -3; lm--) LOGMAR.push({ mar: Math.pow(10, lm / 10), n: 5 });

  var SLOAN = 'CDHKNORSVZ'.split('');
  var SNELLEN_LETTERS = 'CDEFLOPTZ'.split('');
  var HOTV = 'HOTV'.split('');

  // ---------- test definitions ----------

  // Line-by-line letter chart drawn at true size. Shows the selected line and
  // as many smaller lines below it as fit on screen.
  function chartTest(cfg) {
    // A chart can offer several letter sets (cfg.sets); st.set picks one.
    function cur(st) { return cfg.sets ? cfg.sets[st.set] : cfg; }
    // Each line keeps its own letters whatever the zoom or screen width;
    // a narrow screen shows the first n of them.
    function rowLetters(st, i, n) {
      if (!st.rows[i]) st.rows[i] = (cur(st).levels[i].classic && !st.shuffled) ? cur(st).levels[i].classic : pick(cur(st).letters, cur(st).levels[i].n);
      return st.rows[i].slice(0, n);
    }
    return Object.assign({
      far: true, sized: true,
      init: function () {
        var set = cfg.sets ? Math.min(cfg.sets.length - 1, Math.max(0, store.get('set.' + cfg.id, 0) | 0)) : 0;
        return { level: 0, rows: {}, single: false, first: 0, set: set };
      },
      measure: function (st) { return (cfg.sets ? cur(st).name + ' · ' : '') + 'Top line ' + notations(cur(st).levels[st.level].mar) + ' · at ' + fmtDist(S.distance); },
      render: function (stage, st) {
        var labW = S.labels ? 70 : 0;
        var box = stage.getBoundingClientRect(), W = box.width * 0.97 - labW, H = box.height * 0.92 - (S.labels ? 48 : 0);
        var lv = cur(st).levels, i, first = lv.length - 1;
        for (i = 0; i < lv.length; i++) { var s0 = letterPx(lv[i].mar); if (s0 <= H && s0 <= W) { first = i; break; } }
        st.first = first;
        if (st.level < first) st.level = first;
        var chart = el('div', 'chart'), used = 0, shown = 0;
        chart.style.paddingRight = labW + 'px';
        for (i = st.level; i < lv.length; i++) {
          var s = letterPx(lv[i].mar), g = s * cfg.gap;
          var n = Math.min(lv[i].n, Math.max(1, Math.floor((W + g) / (s + g))));
          var top = shown ? s * cfg.rowGap : 0;
          // A colored bar above this line (as on charts that mark 20/30 and 20/20).
          var bar = shown && cur(st).levels[i - 1].bar, barH = bar ? Math.max(3, s * 0.6) : 0;
          if (bar) top += barH + s * cfg.rowGap;
          if (shown && used + top + s > H) break;
          if (bar) {
            var bw = n * s + (n - 1) * g, b = el('div', 'cbar ' + bar);
            b.style.cssText = 'width:' + bw + 'px;height:' + barH + 'px;margin:' + (s * cfg.rowGap) + 'px auto 0';
            chart.appendChild(b);
            top -= barH + s * cfg.rowGap;
            used += barH + s * cfg.rowGap;
          }
          var letters = rowLetters(st, i, n), html = '';
          for (var k = 0; k < n; k++) html += Opt.svg(letters[k], s, 0, k < n - 1 ? g : 0, cur(st).font);
          var row = el('div', 'crow', '<div class="letters">' + html + (S.labels ? '<span class="rowlabel"><b>' + acuity(lv[i].mar) + zoomTag() + '</b><br>' + otherNotations(lv[i].mar) + '</span>' : '') + '</div>');
          row.style.marginTop = top + 'px';
          row.style.height = s + 'px';
          chart.appendChild(row);
          used += top + s; shown++;
          if (st.single) break;
        }
        stage.appendChild(chart);
      },
      hud: function (st) {
        var mar = cur(st).levels[st.level].mar;
        var note = st.first > 0 ? 'Larger lines need you to stand closer than ' + fmtDist(S.distance) + '.' : '';
        return {
          label: 'Top line ' + notations(mar), note: note,
          buttons: [
            { t: 'Bigger', fn: function () { st.level = Math.max(st.first, st.level - 1); }, off: st.level <= st.first },
            { t: 'Smaller', fn: function () { st.level = Math.min(cur(st).levels.length - 1, st.level + 1); }, off: st.level >= cur(st).levels.length - 1 },
            { t: 'New letters', fn: function () { st.rows = {}; st.shuffled = true; } },
            cur(st).levels[0].classic && st.shuffled ? { t: 'Classic letters', fn: function () { st.rows = {}; st.shuffled = false; } } : null,
            cfg.sets ? { t: 'Chart: ' + cur(st).name, fn: function () {
              st.set = (st.set + 1) % cfg.sets.length; st.rows = {}; st.shuffled = false; st.level = 0;
              store.set('set.' + cfg.id, st.set);
            } } : null,
            { t: st.single ? 'Full chart' : 'One line', fn: function () { st.single = !st.single; } }
          ].filter(Boolean)
        };
      },
      swipe: function (st, dir) {
        if (dir === 'up') st.level = Math.min(cur(st).levels.length - 1, st.level + 1);
        else if (dir === 'down') st.level = Math.max(st.first, st.level - 1);
        else { st.rows = {}; st.shuffled = true; }
      },
      key: function (st, k) {
        if (k === 'ArrowDown') st.level = Math.min(cur(st).levels.length - 1, st.level + 1);
        else if (k === 'ArrowUp') st.level = Math.max(st.first, st.level - 1);
        else if (k === ' ' || k === 'n') { st.rows = {}; st.shuffled = true; }
        else return false;
        return true;
      }
    }, cfg);
  }

  // One optotype at a time in a random orientation; the person answers the
  // direction. Pass a size with 3 of 5 correct, then go one step smaller.
  function orientationTest(cfg) {
    var dirs = cfg.dirs === 8 ? [0, 45, 90, 135, 180, 225, 270, 315] : [0, 90, 180, 270];
    function nextDir(prev) { var d; do { d = dirs[Math.floor(Math.random() * dirs.length)]; } while (d === prev); return d; }
    function answer(st, d) {
      if (st.done) return;
      st.last = d === st.dir ? 'right' : 'wrong';
      if (d === st.dir) st.correct++;
      st.trial++;
      if (st.correct >= 3) {
        st.best = st.level;
        if (st.level >= cfg.levels.length - 1) st.done = true; else st.level++;
        st.trial = 0; st.correct = 0;
      } else if (st.trial - st.correct >= 3) {
        st.done = true;
      }
      st.dir = nextDir(st.dir);
    }
    return Object.assign({
      far: true, sized: true,
      pad: true,
      init: function () { return { level: 0, trial: 0, correct: 0, dir: nextDir(-1), best: -1, done: false, started: false, first: 0, last: '' }; },
      measure: function (st) {
        if (st.done) return st.best < 0 ? 'No size passed' : 'Result ' + notations(cfg.levels[st.best].mar);
        return notations(cfg.levels[st.level].mar) + ' · ' + st.correct + ' right of ' + st.trial + ' · at ' + fmtDist(S.distance);
      },
      render: function (stage, st) {
        var box = stage.getBoundingClientRect(), lim = Math.min(box.width, box.height) * 0.8;
        var first = cfg.levels.length - 1;
        for (var i = 0; i < cfg.levels.length; i++) { if (letterPx(cfg.levels[i].mar) <= lim) { first = i; break; } }
        st.first = first;
        if (st.level < first) st.level = first;
        if (st.done) {
          var res;
          if (st.best < 0) res = 'Not read at ' + acuity(cfg.levels[st.first].mar) + ', the largest size that fits at ' + fmtDist(S.distance) + '. Try a shorter distance.';
          else res = '<b>' + acuity(cfg.levels[st.best].mar) + '</b><br>' + notations(cfg.levels[st.best].mar) + '<br><small>Smallest size with 3 of 5 right</small>';
          stage.appendChild(el('div', 'result', '<p class="result-title">Result</p><p class="result-value">' + res + '</p><p class="result-hint">Cover the other eye and tap Restart to test it.</p>'));
          return;
        }
        var wrap = el('div', 'center', Opt.svg(cfg.glyph, letterPx(cfg.levels[st.level].mar), st.dir));
        stage.appendChild(wrap);
      },
      hud: function (st) {
        var mar = cfg.levels[st.level].mar;
        return {
          label: st.done ? 'Done' : notations(mar) + ' · try ' + (st.trial + 1) + ' of 5',
          note: st.done ? '' : (st.last === 'right' ? 'Last answer: right ✓' : st.last === 'wrong' ? 'Last answer: wrong ✗' : 'Answer with the arrows, a swipe, or the keyboard.'),
          buttons: [{ t: 'Restart', fn: function () { Object.assign(st, this.init()); }.bind(this) }],
          pad: st.done ? null : { dirs: dirs, answer: function (d) { answer(st, d); } }
        };
      },
      swipe: function (st, dir, angle) {
        var step = 360 / dirs.length;
        var d = (Math.round(angle / step) * step) % 360;
        answer(st, d);
      },
      key: function (st, k) {
        var map = { ArrowRight: 0, ArrowDown: 90, ArrowLeft: 180, ArrowUp: 270 };
        if (k in map) { answer(st, map[k]); return true; }
        if (k === ' ') { answer(st, -1); return true; }
        return false;
      }
    }, cfg);
  }

  var amslerTest = {
    id: 'amsler', name: 'Amsler grid', cat: 'Retina & macula',
    standard: 'Amsler (1947): 20 × 20 squares of 5 mm, central dot, held 28–30 cm away so each square is 1°.',
    exact: false, fit: 'Exact on screens at least 10 cm across. On a phone the grid is smaller and the viewing distance is shortened to keep each square at 1°.',
    desc: 'Checks the central field for wavy, missing or blurred areas.',
    dist: 'close',
    measure: function (st) { return 'Each square = 1° at ' + Math.round(st.distCm || 30) + ' cm · whole grid = 20° × 20° · result: normal, or mark where lines bend or vanish'; },
    intro: '<p>Wear your reading glasses. Cover one eye and hold the phone at the distance shown at the top.</p><p>Look only at the center dot. Are all lines straight and all squares the same? Are any areas wavy, blurred or missing?</p><p>Repeat with the other eye. See an eye doctor promptly if anything looks distorted or missing, especially if it is new.</p>',
    init: function () { return {}; },
    render: function (stage, st) {
      var box = stage.getBoundingClientRect();
      var side = Math.floor(Math.min(box.width * 0.96, box.height * 0.88, 100 * ppmm()) * Z);
      var cellMm = side / 20 / ppmm();
      st.distCm = cellMm / Math.tan(Math.PI / 180) / 10;
      var lines = '';
      for (var i = 0; i <= 20; i++) lines += '<path d="M' + i + ' 0V20M0 ' + i + 'H20"/>';
      stage.appendChild(el('div', 'center', '<svg viewBox="-0.1 -0.1 20.2 20.2" width="' + side + '" height="' + side + '" fill="none" stroke="currentColor" stroke-width="0.05">' + lines +
        '<rect x="0" y="0" width="20" height="20" stroke-width="0.12"/><circle cx="10" cy="10" r="0.3" fill="currentColor" stroke="none"/></svg>'));
    },
    hud: function (st) {
      var d = st.distCm || 30;
      return {
        label: 'Hold at ' + Math.round(d) + ' cm (' + Math.round(d / 2.54) + ' in) · look at the dot',
        buttons: [{ t: 'Invert colors', fn: function () { S.invert = !S.invert; save(); applyTheme(); } }]
      };
    }
  };

  var astigTest = {
    id: 'astig', name: 'Astigmatic fan (clock dial)', cat: 'Refraction aids',
    standard: 'Clock-dial astigmatic chart: line groups every 30°, numbered like a clock.',
    exact: false, fit: 'Layout follows the clock-dial form; line width is not tied to a specific acuity.',
    desc: 'Lines that look darker or sharper in one direction suggest astigmatism.',
    dist: 'far', far: true,
    measure: function () { return 'Lines every 30° (1 to 12 o’clock) · result: all equal, or the darkest clock numbers (axis ≈ smaller number × 30°)'; },
    intro: '<p>Stand at your test distance with your usual glasses or contacts. Cover one eye.</p><p>Do all lines look equally black and sharp? If some look darker or crisper, note the clock numbers.</p><p>Repeat with the other eye.</p>',
    init: function () { return {}; },
    render: function (stage) {
      var box = stage.getBoundingClientRect(), side = Math.floor(Math.min(box.width, box.height) * 0.94 * Z);
      var g = '';
      for (var h = 1; h <= 12; h++) {
        var a = (h * 30 - 90) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
        for (var o = -1; o <= 1; o++) {
          var off = o * 3;
          g += '<path d="M' + (ca * 18 + px * off).toFixed(2) + ' ' + (sa * 18 + py * off).toFixed(2) + 'L' + (ca * 82 + px * off).toFixed(2) + ' ' + (sa * 82 + py * off).toFixed(2) + '"/>';
        }
        g += '<text x="' + (ca * 92).toFixed(2) + '" y="' + (sa * 92).toFixed(2) + '" text-anchor="middle" dominant-baseline="central" stroke="none" fill="currentColor" font-size="9" font-family="Helvetica, Arial, sans-serif" font-weight="700">' + h + '</text>';
      }
      stage.appendChild(el('div', 'center', '<svg viewBox="-100 -100 200 200" width="' + side + '" height="' + side + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="butt">' + g + '</svg>'));
    },
    hud: function () { return { label: 'Cover one eye · are all lines equally dark?', buttons: [] }; }
  };

  var nearTest = {
    id: 'near', name: 'Near reading card (N-point)', cat: 'Near vision',
    standard: 'N notation (Faculty of Ophthalmologists, 1952): Times New Roman at N5–N24 points, read at 40 cm. Jaeger numbers shown for reference only; Jaeger sizes were never standardized.',
    exact: true, fit: 'Exact once the screen is calibrated.',
    desc: 'Paragraphs from N24 down to N5 for reading vision.',
    dist: 'near', scroll: true, sized: true,
    measure: function () { return 'N-point at 40 cm · result: smallest N size read (N8 ≈ 1.0M ≈ 20/50)'; },
    intro: '<p>Wear your reading glasses if you use them. Hold the phone 40 cm (16 in) from your eyes in good light.</p><p>Cover one eye and read down to the smallest paragraph you can read comfortably. Scroll for smaller text.</p>',
    texts: {
      24: 'Clear eyes see far.',
      18: 'Morning light fell across the kitchen table.',
      14: 'The ferry left the harbor just after nine, carrying a few cars and a crowd of quiet commuters.',
      12: 'She folded the map along its old creases and slid it into her coat, certain they had passed the turn an hour ago.',
      10: 'Bees visit thousands of flowers in a single day, and on the way home they remember the shortest route back to the hive.',
      9: 'The workshop smelled of cedar and machine oil. Each tool hung on its own hook, outlined in paint so a missing one stood out at once.',
      8: 'At the top of the ridge the wind dropped. Below them the valley opened into a patchwork of fields, a river, and a single road winding toward town.',
      6: 'Small print like this appears on medicine labels, receipts and the backs of packages. Most people with healthy near vision can read it at forty centimeters.',
      5: 'This is the smallest size on the card. Reading it easily at forty centimeters means your near vision is very good for everyday tasks.'
    },
    jaeger: { 24: 'J16', 18: 'J14', 14: 'J10', 12: 'J8', 10: 'J6', 9: 'J5', 8: 'J4', 6: 'J2', 5: 'J1' },
    init: function () { return {}; },
    render: function (stage) {
      var card = el('div', 'nearcard'), sizes = [24, 18, 14, 12, 10, 9, 8, 6, 5];
      sizes.forEach(function (n) {
        var px = n * (25.4 / 72) * ppmm() * Z;
        var p = el('div', 'nearrow', '<span class="nlabel"><b>N' + n + '</b> · ≈' + nearTest.jaeger[n] + ' · ' + (n / 8).toFixed(2) + 'M · ≈' + feet((n / 8) / 0.4) + ' (' + metric((n / 8) / 0.4) + ') at 40 cm</span><p style="font-size:' + px.toFixed(2) + 'px">' + esc(nearTest.texts[n]) + '</p>');
        card.appendChild(p);
      });
      stage.appendChild(card);
    },
    hud: function () { return { label: 'Hold at 40 cm (16 in) · scroll for smaller text', buttons: [] }; }
  };

  // Pelli-Robson-style triplets: contrast falls 0.15 log units per triplet.
  var CS = (function () {
    var out = [], prevV = -1;
    for (var i = 0; i < 16; i++) {
      var logcs = i * 0.15, c = Math.pow(10, -logcs);
      var v = Math.round(srgbEncode(1 - c) * 255);
      if (v >= 255) break;
      if (v === prevV) continue;
      prevV = v;
      var actual = 1 - srgbDecode(v / 255);
      out.push({ nominal: logcs, v: v, c: actual, logcs: -Math.log10(actual) });
    }
    return out;
  })();

  var contrastTest = {
    id: 'contrast', name: 'Contrast sensitivity (Pelli-Robson style)', cat: 'Contrast',
    standard: 'Pelli, Robson & Wilkins (1988): Sloan letters in triplets, contrast falling by 0.15 log units per triplet, read at 1 m.',
    exact: false, fit: 'Same triplet steps, but letters are sized to the screen (the printed chart uses 3° letters) and an 8-bit screen stops at about ' + (CS.length ? CS[CS.length - 1].logcs.toFixed(2) : '2') + ' log CS.',
    desc: 'Faint gray letters measure contrast sensitivity, not sharpness.',
    dist: 'far', noInvert: true,
    measure: function (st) {
      var a = CS[st.row * 2], b = CS[st.row * 2 + 1];
      return 'log CS ' + a.logcs.toFixed(2) + (b ? ' / ' + b.logcs.toFixed(2) : '') + ' · result: faintest triplet with 2 of 3 right (normal adult ≈ 1.65 or more)';
    },
    intro: '<p>Use normal room light and medium-high screen brightness. Stand about 1 m (3 ft) away and cover one eye.</p><p>Read each group of three letters, getting fainter. Your score is the faintest group where you read 2 of 3 letters right.</p>',
    init: function () { return { row: 0, rows: {} }; },
    rowCount: function () { return Math.ceil(CS.length / 2); },
    render: function (stage, st) {
      var box = stage.getBoundingClientRect(), W = box.width * 0.94, H = box.height * 0.8;
      var portrait = box.height > box.width;
      var s = (portrait ? Math.min(W / 4.1, H / 4) : Math.min(W / 8, H * 0.45)) * Z;
      var wrap = el('div', portrait ? 'cs cs-col' : 'cs');
      for (var t = st.row * 2; t < Math.min(CS.length, st.row * 2 + 2); t++) {
        if (!st.rows[t]) st.rows[t] = pick(SLOAN, 3);
        var gray = CS[t].v, color = 'rgb(' + gray + ',' + gray + ',' + gray + ')', html = '';
        for (var k = 0; k < 3; k++) html += Opt.svg(st.rows[t][k], s, 0, k < 2 ? s * 0.5 : 0);
        var trip = el('div', 'triplet', html + (S.labels ? '<span class="rowlabel">log CS ' + CS[t].logcs.toFixed(2) + ' · ' + (CS[t].c * 100).toFixed(CS[t].c < 0.1 ? 1 : 0) + '%</span>' : ''));
        trip.style.color = color;
        wrap.appendChild(trip);
      }
      stage.appendChild(wrap);
    },
    hud: function (st) {
      var a = CS[st.row * 2], b = CS[st.row * 2 + 1];
      return {
        label: 'Row ' + (st.row + 1) + ' of ' + this.rowCount() + ' · log CS ' + a.logcs.toFixed(2) + (b ? ' and ' + b.logcs.toFixed(2) : ''),
        note: 'Contrast ' + (a.c * 100).toFixed(a.c < 0.1 ? 1 : 0) + '%' + (b ? ' and ' + (b.c * 100).toFixed(b.c < 0.1 ? 1 : 0) + '%' : ''),
        buttons: [
          { t: 'Stronger', fn: function () { st.row = Math.max(0, st.row - 1); }, off: st.row === 0 },
          { t: 'Fainter', fn: function () { st.row = Math.min(this.rowCount() - 1, st.row + 1); }.bind(this), off: st.row >= this.rowCount() - 1 },
          { t: 'New letters', fn: function () { st.rows = {}; } }
        ]
      };
    },
    swipe: function (st, dir) {
      if (dir === 'up') st.row = Math.min(this.rowCount() - 1, st.row + 1);
      else if (dir === 'down') st.row = Math.max(0, st.row - 1);
      else st.rows = {};
    }
  };

  var NUMS = [2, 3, 5, 6, 7, 8, 9, 12, 15, 16, 25, 26, 29, 35, 42, 45, 57, 73, 74, 96, 97];
  function newPlates() {
    var nums = shuffle(NUMS.filter(function (n) { return n !== 12; }).slice());
    var kinds = ['redgreen', 'redgreen', 'redgreen2', 'redgreen', 'redgreen2', 'redgreen', 'tritan', 'tritan'];
    var plates = [{ palette: 'control', num: 12, seed: (Math.random() * 1e9) | 0 }];
    kinds.forEach(function (k, i) { plates.push({ palette: k, num: nums[i], seed: (Math.random() * 1e9) | 0 }); });
    return plates;
  }
  var colorTest = {
    id: 'color', name: 'Color vision plates', cat: 'Color vision',
    standard: 'Pseudo-isochromatic method (as used by Ishihara and HRR plates): a number in dots of one color family hidden among dots of a confusable family.',
    exact: false, fit: 'Original generated plates, not a published plate set, on an uncalibrated phone screen. Screening and fun only; it cannot diagnose color blindness.',
    desc: '1 control plate, 6 red-green plates and 2 blue-yellow plates.',
    dist: 'near', noInvert: true,
    measure: function (st) {
      var p = st.plates[st.i], kind = { control: 'control', redgreen: 'red-green', redgreen2: 'red-green', tritan: 'blue-yellow' }[p.palette];
      return 'Plate ' + (st.i + 1) + ' of ' + st.plates.length + ' · ' + kind + ' · result: count plates read right out of 8 (screening only)';
    },
    intro: '<p>Use good daylight-like light, full brightness, and turn off night mode, True Tone or blue-light filters.</p><p>Hold the phone at arm’s length and say the number you see in each plate. Then tap Show answer.</p><p>The first plate should be readable by everyone.</p>',
    init: function () { return { i: 0, plates: newPlates(), reveal: false }; },
    render: function (stage, st) {
      var box = stage.getBoundingClientRect(), size = Math.floor(Math.min(Math.min(box.width, box.height) * 0.9 * Z, 2400));
      var c = el('canvas', 'plate');
      stage.appendChild(el('div', 'center')).appendChild(c);
      Plates.draw(c, size, st.plates[st.i]);
    },
    hud: function (st) {
      var p = st.plates[st.i];
      var kind = { control: 'control plate', redgreen: 'red-green', redgreen2: 'red-green', tritan: 'blue-yellow' }[p.palette];
      return {
        label: 'Plate ' + (st.i + 1) + ' of ' + st.plates.length + ' · ' + kind,
        note: st.reveal ? 'The number is ' + p.num + (p.palette === 'control' ? ' (everyone should see it).' : '.') : '',
        keepNote: true,
        buttons: [
          { t: 'Previous', fn: function () { st.i = Math.max(0, st.i - 1); st.reveal = false; }, off: st.i === 0 },
          { t: st.reveal ? 'Hide answer' : 'Show answer', fn: function () { st.reveal = !st.reveal; }, soft: true },
          { t: 'Next', fn: function () { st.i = Math.min(st.plates.length - 1, st.i + 1); st.reveal = false; }, off: st.i >= st.plates.length - 1 },
          { t: 'New set', fn: function () { st.plates = newPlates(); st.i = 0; st.reveal = false; } }
        ]
      };
    },
    swipe: function (st, dir) {
      if (dir === 'left') { st.i = Math.min(st.plates.length - 1, st.i + 1); st.reveal = false; }
      else if (dir === 'right') { st.i = Math.max(0, st.i - 1); st.reveal = false; }
    }
  };

  var duoTest = {
    id: 'duochrome', name: 'Duochrome (red-green) test', cat: 'Refraction aids',
    standard: 'Duochrome test: identical black targets on red (~620 nm) and green (~535 nm) halves, used to check whether a lens is over- or under-corrected.',
    exact: false, fit: 'Screen red and green only approximate the filter wavelengths of a clinical chart.',
    desc: 'Are the letters clearer on red or on green?',
    dist: 'far', far: true, noInvert: true,
    measure: function () { return 'Result: red sharper = more minus (short-sighted or under-corrected) · green sharper = less minus (over-corrected) · equal = balanced'; },
    intro: '<p>Wear your distance glasses or contacts. Stand at your test distance and cover one eye.</p><p>Are the black letters sharper on the red side, the green side, or about the same? Red sharper often means short-sighted (or under-corrected); green sharper can mean over-corrected.</p>',
    init: function () { return { rings: false, letters: pick(SLOAN, 3) }; },
    render: function (stage, st) {
      var box = stage.getBoundingClientRect(), row = box.width >= box.height;
      var hw = row ? box.width / 2 : box.width, hh = row ? box.height : box.height / 2;
      var s = Math.min(hw / 4.4, hh * 0.35) * Z;
      var wrap = el('div', 'duo' + (row ? '' : ' duo-col'));
      ['#e3261c', '#1f9e3a'].forEach(function (bg) {
        var half = el('div', 'duo-half'), html = '';
        half.style.background = bg;
        if (st.rings) {
          var r = '';
          for (var k = 1; k <= 4; k++) r += '<circle r="' + (k * 2.2) + '"/>';
          html = '<svg viewBox="-10 -10 20 20" width="' + (s * 2.6) + '" height="' + (s * 2.6) + '" fill="none" stroke="#000" stroke-width="0.9">' + r + '<circle r="0.6" fill="#000" stroke="none"/></svg>';
        } else {
          for (var i = 0; i < 3; i++) html += Opt.svg(st.letters[i], s, 0, i < 2 ? s * 0.4 : 0);
        }
        half.innerHTML = html;
        wrap.appendChild(half);
      });
      stage.appendChild(wrap);
    },
    hud: function (st) {
      return {
        label: 'Sharper on red, on green, or the same?',
        buttons: [
          { t: st.rings ? 'Letters' : 'Rings', fn: function () { st.rings = !st.rings; } },
          { t: 'New letters', fn: function () { st.letters = pick(SLOAN, 3); } }
        ]
      };
    }
  };

  var TESTS = [
    chartTest({
      id: 'snellen', name: 'Snellen chart', cat: 'Distance acuity',
      standard: 'Snellen letter charts, three letter sets to pick from with the Chart button. Johnson City Eye Clinic chart: nine lines 20/200 to 20/20 (E, FP, TOZ, LPED, PECFD, EDFCZP, FELOPZD, DEFPOTEC, LEFODPCT) in slab-serif letters. 20 ft A4 chart: eight lines 20/200 to 20/20 (N, RD, HZO, SNCV, KDRHO, ZOVSCN, DHKNVRS, OZCHVSDK) in Sloan-style sans-serif letters. Dr Klos’s wall chart: eleven lines 20/200 to 20/10 (E, FP, TOZ, LPED, PECFD, EDFCZP, FELOPZD, DEFPOTEC, LEFODPCT, FDPLTCEO, PEZOLCFTD) in serif letters, with a green bar under 20/30 and a red bar under 20/20. All on a 5 × 5 grid, stroke = 1/5 of letter height; 20/20 (6/6) letters subtend 5 arcmin; letter spacing = 1 letter width. Sizes follow your test distance, not the printed charts’ distances.',
      exact: true, fit: 'Letter sizes are exact for your calibrated screen and distance. Lines too big for the screen are skipped, and a line too wide for the screen shows its first letters.',
      desc: 'The classic eye-doctor letter chart.',
      dist: 'far', letters: SNELLEN_LETTERS, levels: SNELLEN, font: 'serif', gap: 1, rowGap: 1,
      sets: [
        { name: 'Johnson City', levels: SNELLEN, letters: SNELLEN_LETTERS, font: 'serif' },
        { name: '20 ft A4', levels: SNELLEN_A4, letters: SLOAN },
        { name: 'Dr Klos', levels: SNELLEN_KLOS, letters: SNELLEN_LETTERS, font: 'serif' }
      ],
      intro: '<p>Stand at your test distance (set in Settings). Cover one eye.</p><p>Read each line from the top. The smallest line where you read most letters is your result. Swipe up for smaller lines and down for bigger ones.</p><p>Repeat with the other eye.</p>'
    }),
    chartTest({
      id: 'etdrs', name: 'ETDRS / LogMAR chart', cat: 'Distance acuity',
      standard: 'ETDRS (Ferris et al., 1982) with Bailey-Lovie layout and Sloan letters (NAS-NRC, 1980): 5 letters per line, 0.1 logMAR steps from 1.0 to −0.3, letter spacing = 1 letter width, line spacing = next line’s letter height. Matches the ISO 8596 size progression.',
      exact: true, fit: 'Exact sizes and spacing; on narrow screens a line may show fewer than 5 letters.',
      desc: 'The research-standard chart, in logMAR steps.',
      dist: 'far', letters: SLOAN, levels: LOGMAR, gap: 1, rowGap: 1,
      intro: '<p>Stand at your test distance and cover one eye.</p><p>Read each line left to right. Each line is 0.1 logMAR; each letter read counts 0.02. Swipe up for smaller lines.</p>'
    }),
    chartTest({
      id: 'hotv', name: 'HOTV chart', cat: 'Distance acuity',
      standard: 'HOTV letters for children who match rather than name letters, in the same logMAR line sizes and spacing as ETDRS.',
      exact: true, fit: 'Exact sizes; the separate matching card is not included (point to the letters on a piece of paper instead).',
      desc: 'Only H, O, T and V, for young children.',
      dist: 'far', letters: HOTV, levels: LOGMAR, gap: 1, rowGap: 1,
      intro: '<p>Write H, O, T and V on a card for the child to point to. Stand at your test distance and cover one eye.</p><p>The child names or points to each letter. Swipe up for smaller lines.</p>'
    }),
    orientationTest({
      id: 'tumbling-e', name: 'Tumbling E', cat: 'Distance acuity',
      standard: 'Tumbling E optotype: three bars and two gaps of equal width on a 5 × 5 grid, in 4 orientations; sizes in 0.1 logMAR steps; a size passes with 3 of 5 right.',
      exact: true, fit: 'Exact sizes once calibrated.',
      desc: 'Point which way the E faces. No reading needed.',
      dist: 'far', glyph: 'TE', dirs: 4, levels: LOGMAR,
      intro: '<p>Stand at your test distance and cover one eye. A helper holds or watches the phone.</p><p>Say or point which way the bars of the E point. The helper taps that arrow (or swipe that way). 3 right out of 5 moves to a smaller size.</p>'
    }),
    orientationTest({
      id: 'landolt-c', name: 'Landolt C (ISO 8596)', cat: 'Distance acuity',
      standard: 'ISO 8596 Landolt ring: outer diameter 5, ring thickness and gap 1; 8 gap positions; sizes in 0.1 logMAR steps; a size passes with 3 of 5 (60%) right.',
      exact: true, fit: 'Exact sizes and proportions once calibrated.',
      desc: 'The reference optotype for acuity standards.',
      dist: 'far', glyph: 'C', dirs: 8, levels: LOGMAR,
      intro: '<p>Stand at your test distance and cover one eye. A helper holds or watches the phone.</p><p>Say where the gap in the ring is (8 directions, including diagonals). The helper taps that arrow, or swipe that way. 3 right out of 5 moves to a smaller size.</p>'
    }),
    nearTest,
    amslerTest,
    contrastTest,
    colorTest,
    astigTest,
    duoTest
  ];
  var BY_ID = {};
  TESTS.forEach(function (t) { BY_ID[t.id] = t; });
  var CATS = ['Distance acuity', 'Near vision', 'Retina & macula', 'Contrast', 'Color vision', 'Refraction aids'];

  // ---------- views ----------
  var views = ['home', 'settings', 'test'];
  function showView(name) { views.forEach(function (v) { $('#' + v).hidden = v !== name; }); }

  function distLabel(t) {
    if (t.dist === 'far') return t.id === 'contrast' ? 'At 1 m' : 'At ' + fmtDist(S.distance);
    if (t.dist === 'near') return t.id === 'color' ? 'At arm’s length' : 'At 40 cm';
    return 'Close up';
  }

  function renderHome() {
    var lib = $('#library');
    lib.innerHTML = '';
    CATS.forEach(function (cat) {
      var tests = TESTS.filter(function (t) { return t.cat === cat; });
      if (!tests.length) return;
      var sec = el('section', 'cat');
      sec.appendChild(el('h2', null, esc(cat)));
      var grid = el('div', 'grid');
      tests.forEach(function (t) {
        var b = el('button', 'tile');
        b.type = 'button';
        b.innerHTML = '<span class="tile-name">' + esc(t.name) + '</span><span class="tile-desc">' + esc(t.desc) + '</span>' +
          '<span class="tile-meta"><span class="badge ' + (t.exact ? 'ok' : 'approx') + '">' + (t.exact ? 'To standard' : 'Approximation') + '</span>' + esc(distLabel(t)) + '</span>';
        b.addEventListener('click', function () { enterImmersive(); location.hash = '#/test/' + t.id; });
        grid.appendChild(b);
      });
      sec.appendChild(grid);
      lib.appendChild(sec);
    });
    $('#calib-banner').hidden = !!S.ppmm;
    $('#home-distance').textContent = fmtDist(S.distance);
  }

  // ---------- settings ----------
  function renderSettings() {
    var r = $('#ppmm');
    r.value = ppmm().toFixed(2);
    drawCard();
    $('#calib-status').textContent = S.ppmm ? 'Calibrated' : 'Not calibrated yet: sizes are a guess.';
    $('#calib-status').className = 'status ' + (S.ppmm ? 'ok' : 'warn');
    $('#distance').value = S.distance;
    $('#distance-ft').textContent = '= ' + (Math.round(S.distance * 3.28084 * 10) / 10) + ' ft';
    $('#units').value = S.units;
    $('#mirror').checked = S.mirror;
    $('#invert').checked = S.invert;
    $('#labels').checked = S.labels;
  }
  function drawCard() {
    var p = parseFloat($('#ppmm').value), wrap = $('#card-wrap');
    var maxW = wrap.clientWidth || 300;
    var landscape = 85.6 * p <= maxW;
    var w = (landscape ? 85.6 : 53.98) * p, h = (landscape ? 53.98 : 85.6) * p;
    var card = $('#card');
    card.style.width = w + 'px';
    card.style.height = h + 'px';
    $('#ppmm-out').textContent = p.toFixed(2) + ' px/mm';
  }
  function bindSettings() {
    var r = $('#ppmm');
    r.addEventListener('input', drawCard);
    $('#ppmm-minus').addEventListener('click', function () { r.value = (parseFloat(r.value) - 0.02).toFixed(2); drawCard(); });
    $('#ppmm-plus').addEventListener('click', function () { r.value = (parseFloat(r.value) + 0.02).toFixed(2); drawCard(); });
    $('#calib-save').addEventListener('click', function () { S.ppmm = parseFloat(r.value); S.calDpr = dpr(); save(); renderSettings(); toast('Screen calibrated'); });
    $('#distance').addEventListener('change', function () {
      var v = parseFloat(this.value);
      if (v > 0.2 && v < 20) { S.distance = v; save(); }
      renderSettings();
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-dist]'), function (b) {
      b.addEventListener('click', function () { S.distance = parseFloat(b.getAttribute('data-dist')); save(); renderSettings(); });
    });
    $('#units').addEventListener('change', function () { S.units = this.value; save(); });
    $('#mirror').addEventListener('change', function () { S.mirror = this.checked; save(); });
    $('#invert').addEventListener('change', function () { S.invert = this.checked; save(); applyTheme(); });
    $('#labels').addEventListener('change', function () { S.labels = this.checked; save(); });
    $('#reset').addEventListener('click', function () { S = Object.assign({}, DEFAULTS); save(); renderSettings(); toast('Settings reset'); });
    window.addEventListener('resize', function () { if (!$('#settings').hidden) drawCard(); });
  }

  // ---------- test runner ----------
  var cur = null, hudTimer = null;

  function applyTheme() {
    var t = $('#test');
    t.classList.toggle('inv', !!(S.invert && cur && !cur.test.noInvert));
  }

  function openTest(id) {
    var t = BY_ID[id];
    if (!t) { location.hash = '#/'; return; }
    cur = { test: t, st: t.init() };
    showView('test');
    $('#test-title').textContent = t.name;
    applyTheme();
    var intro = $('#intro');
    $('#intro-title').textContent = t.name;
    $('#intro-body').innerHTML = t.intro + '<p class="std"><b>Standard:</b> ' + esc(t.standard) + '</p><p class="std"><b>' + (t.exact ? 'Accuracy' : 'Approximation') + ':</b> ' + esc(t.fit) + '</p>' +
      (t.far ? '<p class="std"><b>Your distance:</b> ' + fmtDist(S.distance) + (S.mirror ? ' (mirror mode on)' : '') + '. Change it in Settings.</p>' : '');
    intro.hidden = false;
    draw();
    showHud(false);
  }

  function closeTest() {
    cur = null;
    releaseImmersive();
    if (location.hash.indexOf('#/test/') === 0) location.hash = '#/';
  }

  function draw() {
    if (!cur) return;
    var stage = $('#stage');
    stage.innerHTML = '';
    stage.className = 'stage' + (cur.test.scroll ? ' scroll' : '') + (S.mirror && cur.test.far ? ' mirror' : '');
    cur.test.render(stage, cur.st);
    var tag = $('#measure');
    var m = S.labels && cur.test.measure ? cur.test.measure(cur.st) : '';
    if (m && Z !== 1 && cur.test.sized) m = 'Zoom ' + Math.round(Z * 100) + '%: shown ' + (Math.round(Z * 100) / 100) + '× the chart size, so these values don’t hold. Reset to 100% to measure. · ' + m;
    syncZoom();
    tag.textContent = m;
    tag.hidden = !m;
    drawHud();
  }

  function drawHud() {
    var h = cur.test.hud(cur.st);
    $('#hud-label').textContent = h.label || '';
    var note = $('#hud-note');
    note.textContent = h.note || '';
    note.hidden = !h.note;
    var bar = $('#hud-buttons');
    bar.innerHTML = '';
    (h.buttons || []).forEach(function (b) {
      var btn = el('button', 'hbtn' + (b.soft ? ' soft' : ''), esc(b.t));
      btn.type = 'button';
      btn.disabled = !!b.off;
      btn.addEventListener('click', function (e) { e.stopPropagation(); b.fn(); draw(); poke(); });
      bar.appendChild(btn);
    });
    $('#hud-buttons').hidden = !(h.buttons && h.buttons.length);
    var pad = $('#pad');
    pad.innerHTML = '';
    pad.hidden = !h.pad;
    if (h.pad) {
      var layout = [225, 270, 315, 180, -1, 0, 135, 90, 45];
      layout.forEach(function (d) {
        var b = el('button', 'pbtn');
        b.type = 'button';
        if (d === -1) { b.textContent = '?'; b.title = 'Can’t tell'; b.setAttribute('aria-label', 'Can’t tell'); }
        else if (h.pad.dirs.indexOf(d) < 0) { b.className += ' blank'; b.disabled = true; }
        else { b.innerHTML = '<span style="display:inline-block;transform:rotate(' + d + 'deg)">→</span>'; b.setAttribute('aria-label', 'Direction ' + d + ' degrees'); }
        b.addEventListener('click', function (e) { e.stopPropagation(); h.pad.answer(d); draw(); });
        pad.appendChild(b);
      });
    }
  }

  function showHud(stay) {
    var t = $('#test');
    t.classList.remove('hud-off');
    clearTimeout(hudTimer);
    if (!stay) hudTimer = setTimeout(function () { if ($('#intro').hidden) t.classList.add('hud-off'); }, 3500);
  }
  function poke() { showHud(false); }
  function toggleHud() {
    var t = $('#test');
    if (t.classList.contains('hud-off')) showHud(false);
    else { clearTimeout(hudTimer); t.classList.add('hud-off'); }
  }

  function bindStage() {
    var stage = $('#stage'), sx = 0, sy = 0, down = false;
    var pointers = 0, multi = false;
    function zoomed() { return window.visualViewport && window.visualViewport.scale > 1.05; }
    stage.addEventListener('pointerdown', function (e) {
      pointers++;
      if (pointers > 1) multi = true;
      down = true; sx = e.clientX; sy = e.clientY;
    });
    stage.addEventListener('pointerup', function (e) {
      pointers = Math.max(0, pointers - 1);
      // A pinch, or a pan while pinch-zoomed in, is not a swipe.
      if (multi || zoomed()) { if (!pointers) multi = false; down = false; return; }
      if (!down || !cur) return;
      down = false;
      var dx = e.clientX - sx, dy = e.clientY - sy, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 12) { toggleHud(); return; }
      if (cur.test.scroll || dist < 40 || !cur.test.swipe) return;
      var mx = dx;
      var angle = (Math.atan2(dy, mx) * 180 / Math.PI + 360) % 360;
      var dir = Math.abs(dx) > Math.abs(dy) ? (mx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      cur.test.swipe(cur.st, dir, angle);
      draw();
    });
    stage.addEventListener('pointercancel', function () { down = false; pointers = Math.max(0, pointers - 1); if (!pointers) multi = false; });
    document.addEventListener('keydown', function (e) {
      if (!cur) return;
      if (e.key === 'Escape') { if (!$('#intro').hidden) $('#intro').hidden = true; else closeTest(); return; }
      if (!$('#intro').hidden) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startTest(); } return; }
      if (e.key === '+' || e.key === '=') { setZoom(Z * 1.1); return; }
      if (e.key === '-' || e.key === '_') { setZoom(Z / 1.1); return; }
      if (e.key === '0') { setZoom(1); return; }
      if (cur.test.key && cur.test.key(cur.st, e.key)) { e.preventDefault(); draw(); }
    });
    $('#close').addEventListener('click', function (e) { e.stopPropagation(); closeTest(); });
    $('#info').addEventListener('click', function (e) { e.stopPropagation(); $('#intro').hidden = false; showHud(true); });
    $('#intro-start').addEventListener('click', startTest);
    var rt;
    // Redraw only when the layout really changes (rotation, window size,
    // browser zoom), not when a pinch only magnifies the view.
    var lastLayout = '';
    function layoutKey() { var t = $('#test'); return t.clientWidth + 'x' + t.clientHeight + '@' + dpr(); }
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { var k = layoutKey(); if (k !== lastLayout) { lastLayout = k; draw(); } }, 120);
    });
  }
  // ---------- zoom ----------
  function setZoom(z) {
    z = Math.max(0.25, Math.min(4, z));
    if (Math.abs(z - 1) < 0.03) z = 1;
    Z = Math.round(z * 100) / 100;
    draw();
    poke();
  }
  function syncZoom() {
    var r = $('#zoom');
    r.value = (Math.log(Z) / Math.LN2).toFixed(2);
    $('#zoom-out').textContent = Math.round(Z * 100) + '%';
    $('#zoom-reset').disabled = Z === 1;
    $('#zoombar').classList.toggle('off100', Z !== 1);
  }
  function bindZoom() {
    var r = $('#zoom');
    r.addEventListener('input', function (e) { e.stopPropagation(); setZoom(Math.pow(2, parseFloat(r.value))); });
    $('#zoom-minus').addEventListener('click', function (e) { e.stopPropagation(); setZoom(Z / 1.1); });
    $('#zoom-plus').addEventListener('click', function (e) { e.stopPropagation(); setZoom(Z * 1.1); });
    $('#zoom-reset').addEventListener('click', function (e) { e.stopPropagation(); setZoom(1); });
    ['pointerdown', 'pointerup'].forEach(function (ev) { $('#zoombar').addEventListener(ev, function (e) { e.stopPropagation(); }); });
  }

  function startTest() { $('#intro').hidden = true; enterImmersive(); showHud(false); }

  // ---------- fullscreen + keep awake ----------
  var wakeLock = null;
  function enterImmersive() {
    var d = document.documentElement;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).catch(function () {});
        else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen();
      }
    } catch (e) { /* not supported (iPhone Safari) */ }
    requestWake();
  }
  function requestWake() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        navigator.wakeLock.request('screen').then(function (l) {
          wakeLock = l;
          l.addEventListener('release', function () { wakeLock = null; });
        }).catch(function () {});
      }
    } catch (e) { /* ignore */ }
  }
  function releaseImmersive() {
    try { if (wakeLock) wakeLock.release(); } catch (e) { /* ignore */ }
    wakeLock = null;
    try {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
      else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (e) { /* ignore */ }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && cur) requestWake(); });

  // ---------- toast ----------
  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }

  // ---------- routing ----------
  function route() {
    var h = location.hash || '#/';
    if (h.indexOf('#/test/') === 0) { openTest(h.slice(7)); return; }
    if (cur) { cur = null; releaseImmersive(); }
    if (h === '#/settings') { showView('settings'); renderSettings(); return; }
    showView('home');
    renderHome();
  }

  function init() {
    bindSettings();
    bindStage();
    bindZoom();
    window.addEventListener('hashchange', route);
    route();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  // exposed for tests
  window.EyeApp = { tests: TESTS, letterMm: letterMm, contrastLevels: CS };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
