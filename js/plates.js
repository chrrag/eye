/*
 * Original pseudo-isochromatic plates: a number drawn in dots of one colour
 * family on a background of dots in a confusable colour family, with lightness
 * noise in both so the figure can't be found by brightness alone.
 * These are generated, not copies of any published plate set.
 */
(function (global) {
  'use strict';

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var PALETTES = {
    // Visible to everyone: differs in hue and lightness.
    control: {
      fig: ['#e8742f', '#f08a3e', '#dc6526', '#f29b55', '#e47f3a'],
      bg: ['#5f789b', '#6d86a8', '#7d95b5', '#8aa0bd', '#54708f']
    },
    // Red-green (protan / deutan) confusion: orange-red vs olive-green.
    redgreen: {
      fig: ['#d4895f', '#cc7f58', '#dd9467', '#c97a50', '#e6a07a', '#b86e48'],
      bg: ['#9fa65f', '#a9ad69', '#959d58', '#b1b36f', '#c0bf80', '#878f4e']
    },
    // Red-green, second hue pair: rose vs grey-green.
    redgreen2: {
      fig: ['#d68a8a', '#cf7e80', '#de9696', '#c57376', '#e3a3a1', '#b9696c'],
      bg: ['#9aaa8a', '#a4b393', '#90a081', '#adbb9c', '#879876', '#b6c2a5']
    },
    // Blue-yellow (tritan) confusion: violet-blue vs khaki.
    tritan: {
      fig: ['#8a93d0', '#7f89c7', '#96a0d8', '#7480bf', '#a3acdf'],
      bg: ['#a8a874', '#b2b17d', '#9e9f6b', '#bbb986', '#949563']
    }
  };

  function packDots(rnd) {
    var dots = [], cell = 0.12, grid = {};
    var sizes = [0.048, 0.038, 0.03, 0.024, 0.019, 0.015, 0.012];
    var tries = [300, 500, 700, 900, 1100, 1300, 1600];
    for (var k = 0; k < sizes.length; k++) {
      for (var t = 0; t < tries[k]; t++) {
        var r = sizes[k] * (0.85 + rnd() * 0.3);
        var a = rnd() * 2 * Math.PI, rr = Math.sqrt(rnd()) * (0.97 - r);
        var x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        var gx = Math.floor((x + 1) / cell), gy = Math.floor((y + 1) / cell), ok = true;
        for (var i = gx - 1; i <= gx + 1 && ok; i++) {
          for (var j = gy - 1; j <= gy + 1 && ok; j++) {
            var b = grid[i + ',' + j];
            if (!b) continue;
            for (var q = 0; q < b.length; q++) {
              var o = b[q], dx = o.x - x, dy = o.y - y, m = o.r + r + 0.007;
              if (dx * dx + dy * dy < m * m) { ok = false; break; }
            }
          }
        }
        if (!ok) continue;
        var d = { x: x, y: y, r: r };
        dots.push(d);
        var key = gx + ',' + gy;
        (grid[key] || (grid[key] = [])).push(d);
      }
    }
    return dots;
  }

  function figureMask(num) {
    var M = 256, c = document.createElement('canvas');
    c.width = c.height = M;
    var ctx = c.getContext('2d');
    var s = String(num);
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + Math.round(M * (s.length > 1 ? 0.5 : 0.62)) + 'px "Arial Black", Arial, Helvetica, sans-serif';
    ctx.fillText(s, M / 2, M / 2 + M * 0.03);
    var data = ctx.getImageData(0, 0, M, M).data;
    return function (x, y) {
      var px = Math.floor((x + 1) / 2 * M), py = Math.floor((y + 1) / 2 * M);
      if (px < 0 || py < 0 || px >= M || py >= M) return false;
      return data[(py * M + px) * 4 + 3] > 110;
    };
  }

  /** Draw `plate` ({num, palette, seed}) into `canvas` at `cssSize` CSS pixels. */
  function draw(canvas, cssSize, plate) {
    var dpr = Math.min(global.devicePixelRatio || 1, 3);
    var N = Math.round(cssSize * dpr), R = N / 2;
    canvas.width = canvas.height = N;
    canvas.style.width = canvas.style.height = cssSize + 'px';
    var ctx = canvas.getContext('2d');
    var pal = PALETTES[plate.palette];
    var rnd = rng(plate.seed);
    var inFig = figureMask(plate.num);
    var dots = packDots(rnd);
    ctx.clearRect(0, 0, N, N);
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i];
      var set = inFig(d.x, d.y) ? pal.fig : pal.bg;
      ctx.fillStyle = set[Math.floor(rnd() * set.length)];
      ctx.beginPath();
      ctx.arc(R + d.x * R, R + d.y * R, d.r * R, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  global.Plates = { draw: draw, palettes: Object.keys(PALETTES) };
})(window);
