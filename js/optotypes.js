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
  // S has no clean polygon, so it is drawn as a 1-unit stroke.
  var STROKED = {
    S: 'M4.35 1.15C3.95 0.65 3.3 0.5 2.5 0.5C1.4 0.5 0.6 0.95 0.6 1.6C0.6 2.35 1.5 2.5 2.5 2.5C3.5 2.5 4.4 2.65 4.4 3.4C4.4 4.1 3.6 4.5 2.5 4.5C1.65 4.5 1 4.3 0.6 3.8'
  };

  function inner(ch) {
    if (STROKED[ch]) return '<path fill="none" stroke="currentColor" stroke-width="1" d="' + STROKED[ch] + '"/>';
    return '<path fill="currentColor" fill-rule="evenodd" d="' + FILLED[ch] + '"/>';
  }

  /** SVG markup for one optotype `ch` of size `px`, rotated `rot` degrees clockwise. */
  function svg(ch, px, rot, marginRight) {
    var t = rot ? ' transform="rotate(' + rot + ' 2.5 2.5)"' : '';
    var style = marginRight ? ' style="margin-right:' + marginRight + 'px"' : '';
    return '<svg class="opt" viewBox="0 0 5 5" width="' + px + '" height="' + px + '"' + style +
      ' overflow="hidden" aria-hidden="true" focusable="false"><g' + t + '>' + inner(ch) + '</g></svg>';
  }

  global.Optotypes = { svg: svg, filled: FILLED, stroked: STROKED };
})(window);
