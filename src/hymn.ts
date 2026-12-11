// "All Is Well": the English tune William Clayton set his words to at Locust Creek, Iowa,
// on 15 April 1846. Public domain. Transcribed from the 1844 Sacred Harp printing
// (J. T. White; earlier in Dingley 1842), via hymnary.org. Note values in bars 3, 4, 7, 9–16
// were reconstructed where the source extraction was ambiguous: flag for the historian review.
//
// The "Winter Quarters" tune Latter-day Saints sing today came later (1889), so it is not used.

export type Note = [midi: number, beats: number]; // midi 0 = a rest (a breath)

const A: Note[] = [[67, 1], [67, 0.75], [69, 0.25], [71, 1.5], [67, 0.5]];
const B: Note[] = [[66, 0.5], [67, 0.5], [69, 0.5], [71, 0.5], [72, 2]];
const C: Note[] = [[71, 0.75], [67, 0.25], [69, 2], [0, 1]];
const D: Note[] = [[67, 0.75], [66, 0.25], [67, 2], [0, 1]];
const D2: Note[] = [[67, 0.75], [66, 0.25], [67, 2], [71, 0.5], [72, 0.5]];

/** Sixteen bars of 4/4 in G major, one bar per array. */
export const ALL_IS_WELL: Note[][] = [
  A, B, C, D,
  A, B, C, D2,
  [[74, 0.5], [74, 0.5], [74, 2], [72, 0.5], [71, 0.5]],
  [[72, 0.5], [72, 0.5], [72, 2], [71, 0.5], [69, 0.5]],
  [[71, 0.5], [72, 0.5], [74, 2], [72, 0.5], [71, 0.5]],
  [[69, 0.5], [69, 0.5], [69, 2.5], [62, 0.5]],
  [[67, 0.5], [66, 0.5], [67, 2], [69, 1]],
  [[71, 0.5], [72, 0.5], [74, 2], [0, 1]],
  [[71, 0.75], [67, 0.25], [69, 2], [0, 1]],
  [[67, 0.75], [66, 0.25], [67, 3]],
];

// One chord per bar, as MIDI notes around G3.
const G = [55, 59, 62], Cc = [48, 52, 55], Dd = [50, 54, 57], Am = [45, 48, 52];
export const ALL_IS_WELL_CHORDS = [G, Cc, Dd, G, G, Cc, Dd, G, G, Am, G, Dd, G, G, Dd, G];

/** Clayton's words, 1846 (public domain). One line per two bars. Verse 1 and verse 4. */
export const VERSES: string[][] = [
  [
    'Come, come, ye Saints, no toil nor labor fear;',
    'But with joy wend your way.',
    'Though hard to you this journey may appear,',
    'Grace shall be as your day.',
    '’Tis better far for us to strive',
    'Our useless cares from us to drive;',
    'Do this, and joy your hearts will swell—',
    'All is well! All is well!',
  ],
  [
    'And should we die before our journey’s through,',
    'Happy day! All is well!',
    'We then are free from toil and sorrow, too;',
    'With the just we shall dwell!',
    'But if our lives are spared again',
    'To see the Saints their rest obtain,',
    'Oh, how we’ll make this chorus swell—',
    'All is well! All is well!',
  ],
];

/** Bars (0-based) in each line that end in a breath: the player lets go there. */
export const BREATH_BARS = new Set([2, 3, 6, 13, 14]);

// An ORIGINAL quickstep in D major, played by the band (not a hymn), four phrases of four bars.
export const QUICKSTEP: Note[] = [
  [66, 1], [69, 1], [71, 1], [69, 1], [74, 2], [73, 1], [71, 1], [69, 1], [66, 1], [67, 1], [69, 1], [69, 4],
  [69, 1], [71, 1], [74, 1], [73, 1], [71, 2], [69, 2], [67, 1], [66, 1], [64, 1], [66, 1], [64, 4],
  [74, 1], [74, 1], [76, 1], [78, 1], [79, 2], [78, 1], [76, 1], [74, 1], [71, 1], [73, 1], [74, 1], [76, 4],
  [78, 1], [76, 1], [74, 1], [71, 1], [69, 2], [74, 1], [71, 1], [69, 1], [66, 1], [64, 1], [64, 1], [62, 4],
];
export const QUICKSTEP_ROOTS = [38, 43, 38, 45, 38, 43, 40, 45, 38, 43, 47, 45, 38, 43, 45, 38];
