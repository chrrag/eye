/*
 * Optotypes drawn on a 5 x 5 grid with a stroke of 1 unit, so a letter of
 * height h has a stroke of h/5 (the convention used by Snellen, Sloan and
 * ISO 8596 optotypes).
 */
(function (global) {
  'use strict';

  // Filled outlines on a 5 x 5 grid (stroke 1 = 1/5 of letter height), drawn
  // with the even-odd rule so bowls and rings have their holes.
  var FILLED = {
    C: 'M4.949 2A2.5 2.5 0 1 0 4.949 3L3.914 3A1.5 1.5 0 1 1 3.914 2Z',
    D: 'M0 0H2.5A2.5 2.5 0 0 1 2.5 5H0ZM1 1V4H2.5A1.5 1.5 0 0 0 2.5 1Z',
    E: 'M0 0H5V1H1V2H4V3H1V4H5V5H0Z',
    F: 'M0 0H5V1H1V2H4V3H1V5H0Z',
    H: 'M0 0H1V2H4V0H5V5H4V3H1V5H0Z',
    K: 'M0 0H1V2.1L3.6 0H5L2.2 2.3L5 5H3.6L1.5 2.95L1 3.35V5H0Z',
    L: 'M0 0H1V4H5V5H0Z',
    N: 'M0 0H1.2L4 3.55V0H5V5H3.8L1 1.45V5H0Z',
    O: 'M2.5 0A2.5 2.5 0 1 1 2.5 5A2.5 2.5 0 1 1 2.5 0ZM2.5 1A1.5 1.5 0 1 0 2.5 4A1.5 1.5 0 1 0 2.5 1Z',
    P: 'M0 0H3.5A1.5 1.5 0 0 1 3.5 3H1V5H0ZM1 1V2H3.5A0.5 0.5 0 0 0 3.5 1Z',
    R: 'M0 0H3.5A1.5 1.5 0 0 1 4.05 2.9L5 5H3.9L3 3H1V5H0ZM1 1V2H3.5A0.5 0.5 0 0 0 3.5 1Z',
    T: 'M0 0H5V1H3V5H2V1H0Z',
    V: 'M0 0H1.08L2.5 3.85L3.92 0H5L3.05 5H1.95Z',
    Z: 'M0 0H5V1L1.5 4H5V5H0V4L3.5 1H0Z',
    // Tumbling E: three bars and two gaps of equal width, open side to the right.
    TE: 'M0 0H5V1H1V2H5V3H1V4H5V5H0Z'
  };
  // Slab-serif letters in the style of the printed Snellen chart (Rockwell-like
  // block serifs), still on the 5 x 5 grid with strokes of 1 unit. Each letter
  // is a list of shapes (rectangles [x, y, w, h] or even-odd paths), drawn as
  // separate paths so overlapping pieces simply join.
  var SERIF = {
    C: [[4.0, 1.4, 0.95, 0.85], 'M4.745 1.4A2.5 2.5 0 1 0 4.745 3.6L3.52 3.6A1.5 1.5 0 1 1 3.52 1.4Z'],
    D: ['M0 0H2.6A2.4 2.5 0 0 1 2.6 5H0V4.2H0.6V0.8H0ZM1.6 1V4H2.6A1.4 1.5 0 0 0 2.6 1Z'],
    E: [[0.6, 0, 1, 5], [0, 0, 5, 1], [0, 4, 5, 1], [0.6, 2, 2.8, 1], [3.1, 1.6, 0.65, 1.8], [4.35, 0, 0.65, 1.7], [4.35, 3.3, 0.65, 1.7]],
    F: [[0.6, 0, 1, 5], [0, 0, 5, 1], [0.6, 2, 2.8, 1], [3.1, 1.6, 0.65, 1.8], [4.35, 0, 0.65, 1.7], [0, 4.2, 2.8, 0.8]],
    L: [[0.6, 0, 1, 5], [0, 0, 2.6, 0.8], [0, 4, 5, 1], [4.35, 3.3, 0.65, 1.7]],
    O: ['M2.5 0A2.5 2.5 0 1 1 2.5 5A2.5 2.5 0 1 1 2.5 0ZM2.5 1A1.5 1.5 0 1 0 2.5 4A1.5 1.5 0 1 0 2.5 1Z'],
    P: ['M0 0H3.2A1.5 1.5 0 0 1 3.2 3H1.6V4.2H2.8V5H0V4.2H0.6V0.8H0ZM1.6 1V2H3.2A0.5 0.5 0 0 0 3.2 1Z'],
    T: [[0, 0, 5, 1], [2, 0, 1, 5], [0, 0, 0.65, 1.7], [4.35, 0, 0.65, 1.7], [1.1, 4.2, 2.8, 0.8]],
    Z: [[0, 0, 5, 1], [0, 4, 5, 1], 'M3.6 1H4.9L1.4 4H0.1Z', [0, 0, 0.65, 1.7], [4.35, 3.3, 0.65, 1.7]]
  };
  function shape(d) {
    if (typeof d === 'string') return d;
    return 'M' + d[0] + ' ' + d[1] + 'h' + d[2] + 'v' + d[3] + 'h' + (-d[2]) + 'Z';
  }
  // S has no clean polygon, so it is drawn as a 1-unit stroke.
  var STROKED = {
    S: 'M4.35 1.15C3.95 0.65 3.3 0.5 2.5 0.5C1.4 0.5 0.6 0.95 0.6 1.6C0.6 2.35 1.5 2.5 2.5 2.5C3.5 2.5 4.4 2.65 4.4 3.4C4.4 4.1 3.6 4.5 2.5 4.5C1.65 4.5 1 4.3 0.6 3.8'
  };

  function inner(ch, set) {
    if (set === 'serif' && SERIF[ch]) {
      return SERIF[ch].map(function (d) {
        return '<path fill="currentColor" fill-rule="evenodd" d="' + shape(d) + '"/>';
      }).join('');
    }
    if (STROKED[ch]) return '<path fill="none" stroke="currentColor" stroke-width="1" d="' + STROKED[ch] + '"/>';
    return '<path fill="currentColor" fill-rule="evenodd" d="' + FILLED[ch] + '"/>';
  }

  /**
   * SVG markup for one optotype `ch` of size `px`, rotated `rot` degrees
   * clockwise. `set` 'serif' picks the slab-serif Snellen letters.
   */
  function svg(ch, px, rot, marginRight, set) {
    var t = rot ? ' transform="rotate(' + rot + ' 2.5 2.5)"' : '';
    var style = marginRight ? ' style="margin-right:' + marginRight + 'px"' : '';
    return '<svg class="opt" viewBox="0 0 5 5" width="' + px + '" height="' + px + '"' + style +
      ' overflow="hidden" aria-hidden="true" focusable="false"><g' + t + '>' + inner(ch, set) + '</g></svg>';
  }

  global.Optotypes = { svg: svg, filled: FILLED, stroked: STROKED, serif: SERIF };
})(window);
