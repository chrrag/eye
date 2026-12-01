/*
 * Optotypes drawn on a 5 x 5 grid with a stroke of 1 unit, so a letter of
 * height h has a stroke of h/5 (the convention used by Snellen, Sloan and
 * ISO 8596 optotypes).
 */
(function (global) {
  'use strict';

  var PATHS = {
    D: 'M0.5 0.5H2.5A2 2 0 0 1 2.5 4.5H0.5Z',
    E: 'M5 0.5H0.5V4.5H5M0.5 2.5H4.4',
    F: 'M5 0.5H0.5V5M0.5 2.5H4.4',
    H: 'M0.5 0V5M4.5 0V5M0.5 2.5H4.5',
    K: 'M0.5 0V5M4.85 0.15L0.8 3.5M2.05 2.45L4.9 4.95',
    L: 'M0.5 0V4.5H5',
    N: 'M0.5 5V0M4.5 0V5M0.55 0.25L4.45 4.75',
    P: 'M0.5 5V0.5H3.25A1.25 1.25 0 0 1 3.25 3H0.5',
    R: 'M0.5 5V0.5H3.25A1.25 1.25 0 0 1 3.25 3H0.5M2.6 3L4.7 5',
    S: 'M4.35 1.15C3.95 0.65 3.3 0.5 2.5 0.5C1.4 0.5 0.6 0.95 0.6 1.6C0.6 2.35 1.5 2.5 2.5 2.5C3.5 2.5 4.4 2.65 4.4 3.4C4.4 4.1 3.6 4.5 2.5 4.5C1.65 4.5 1 4.3 0.6 3.8',
    T: 'M0 0.5H5M2.5 0.5V5',
    V: 'M0.45 0L2.5 4.85M4.55 0L2.5 4.85',
    Z: 'M0 0.5H5M0 4.5H5M4.6 0.8L0.4 4.2',
    // Tumbling E: three equal bars and two equal gaps, open side to the right.
    TE: 'M5 0.5H0.5V4.5H5M0.5 2.5H5'
  };

  var uid = 0;

  function inner(ch) {
    if (ch === 'O') return '<circle cx="2.5" cy="2.5" r="2"/>';
    if (ch === 'C') {
      // Ring: outer diameter 5, thickness 1, gap 1 (ISO 8596 Landolt C / Sloan C).
      var id = 'gap' + (++uid);
      return '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="5" height="5">' +
        '<rect width="5" height="5" fill="#fff"/><rect x="2.5" y="2" width="3" height="1" fill="#000"/></mask>' +
        '<circle cx="2.5" cy="2.5" r="2" mask="url(#' + id + ')"/>';
    }
    return '<path d="' + PATHS[ch] + '"/>';
  }

  /** SVG markup for one optotype `ch` of size `px`, rotated `rot` degrees clockwise. */
  function svg(ch, px, rot, marginRight) {
    var t = rot ? ' transform="rotate(' + rot + ' 2.5 2.5)"' : '';
    var style = marginRight ? ' style="margin-right:' + marginRight + 'px"' : '';
    return '<svg class="opt" viewBox="0 0 5 5" width="' + px + '" height="' + px + '"' + style +
      ' fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="miter" stroke-miterlimit="3"' +
      ' overflow="hidden" aria-hidden="true" focusable="false"><g' + t + '>' + inner(ch) + '</g></svg>';
  }

  global.Optotypes = { svg: svg };
})(window);
