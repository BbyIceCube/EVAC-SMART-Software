/* ============================================================================
   2D & 3D Architectural Floor Plan + Shortest Exit Path Engine
   Pure HTML / CSS / JS + WebGL2 (No text labels or circles on the floor plan)
   ============================================================================ */

(() => {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. ARCHITECTURAL FLOOR PLAN GEOMETRY (1038 x 780 coordinate space)
  // --------------------------------------------------------------------------
  const PLAN_W = 1038;
  const PLAN_H = 780;
  const CENTER_X = 512;
  const CENTER_Y = 393;
  const PIXELS_PER_METER = 20; // Scale for distance & walking time estimates
  const WALK_SPEED_MPS = 1.35; // Typical indoor brisk evacuation walk speed

  function arcPoints(cx, cy, r, a0, a1, steps = 16) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = a0 + ((a1 - a0) * i) / steps;
      pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
    }
    return pts;
  }

  // Outer building perimeter polygon (clockwise)
  const OUTER_FOOTPRINT = [
    [12, 18],
    [1012, 18],
    [1012, 215],
    [998, 215],
    [998, 261],
    [1012, 261],
    [1012, 662],
    [683, 662],
    [683, 760],
    [605, 760],
    [605, 768],
    [376, 768],
    [376, 760],
    [357, 760],
    [357, 768],
    [12, 768],
    [12, 497],
    [91, 497],
    [91, 221],
    [12, 221],
  ];

  // Two building exits (Top-Left Staircase & Bottom-Right Staircase)
  const EXITS = [
    {
      id: "exit-nw",
      name: "Exit 1 (North-West Stairs)",
      x: 104,
      y: 122,
      pad: { x: 82, y: 106, w: 44, h: 36 },
    },
    {
      id: "exit-se",
      name: "Exit 2 (South-East Stairs)",
      x: 916,
      y: 620,
      pad: { x: 898, y: 598, w: 36, h: 44 },
    },
  ];

  // Named selectable locations for the UI dropdown (never rendered as text on map)
  const PRESET_LOCATIONS = [
    { group: "Top Wing", name: "Top Room 1 (West)", x: 192, y: 84 },
    { group: "Top Wing", name: "Top Room 2", x: 340, y: 84 },
    { group: "Top Wing", name: "Top Room 3", x: 528, y: 84 },
    { group: "Top Wing", name: "Top Room 4", x: 702, y: 84 },
    { group: "Top Wing", name: "Top Room 5", x: 850, y: 84 },
    { group: "Top Wing", name: "Top Room 6 (East)", x: 964, y: 84 },

    { group: "Left Wing", name: "West Room 1 (Upper)", x: 180, y: 253 },
    { group: "Left Wing", name: "West Room 2", x: 180, y: 322 },
    { group: "Left Wing", name: "West Room 3", x: 180, y: 420 },
    { group: "Left Wing", name: "West Room 4 (Lower-Left)", x: 76, y: 540 },
    { group: "Left Wing", name: "West Room 5 (Lower-Right)", x: 206, y: 532 },

    { group: "Central Block", name: "Central Hall", x: 510, y: 335 },
    { group: "Central Block", name: "Central Lower-Left Room", x: 428, y: 528 },
    { group: "Central Block", name: "Central Lower-Right Room", x: 540, y: 520 },

    { group: "Right Block", name: "East Island Upper Room", x: 752, y: 308 },
    { group: "Right Block", name: "East Island Lower Room", x: 762, y: 420 },
    { group: "Right Block", name: "Far-East Upper Room", x: 956, y: 270 },
    { group: "Right Block", name: "Far-East Middle Room", x: 952, y: 454 },

    { group: "Bottom Wing", name: "South Room 1 (West)", x: 76, y: 715 },
    { group: "Bottom Wing", name: "South Room 2", x: 218, y: 715 },
    { group: "Bottom Wing", name: "South Room 3", x: 402, y: 715 },
    { group: "Bottom Wing", name: "South Room 4 (East)", x: 596, y: 712 },

    { group: "Corridors", name: "North Corridor (West)", x: 200, y: 185 },
    { group: "Corridors", name: "North Corridor (Center)", x: 490, y: 185 },
    { group: "Corridors", name: "North Corridor (East)", x: 790, y: 185 },
    { group: "Corridors", name: "West Corridor", x: 320, y: 410 },
    { group: "Corridors", name: "Inner-East Corridor", x: 642, y: 410 },
    { group: "Corridors", name: "Outer-East Corridor", x: 858, y: 410 },
    { group: "Corridors", name: "South Corridor (West)", x: 160, y: 622 },
    { group: "Corridors", name: "South Corridor (Center)", x: 470, y: 622 },
    { group: "Corridors", name: "South-East Lobby", x: 740, y: 580 },
  ];

  // Distinct room polygons (corridor is the exposed base footprint)
  const ROOMS = [
    // Top row (7 rooms)
    { kind: "stair-blue", pts: [[12, 18], [141, 18], [141, 149], [12, 149]] },
    { kind: "room-warm", pts: [[141, 18], [244, 18], [244, 149], [141, 149]] },
    { kind: "room-light", pts: [[244, 18], [435, 18], [435, 149], [244, 149]] },
    { kind: "room-warm", pts: [[435, 18], [620, 18], [620, 149], [435, 149]] },
    { kind: "room-mid", pts: [[620, 18], [785, 18], [785, 149], [620, 149]] },
    { kind: "room-warm", pts: [[785, 18], [915, 18], [915, 149], [785, 149]] },
    { kind: "room-mid", pts: [[915, 18], [1012, 18], [1012, 191], [967, 191], [967, 149], [915, 149]] },

    // Far-right wing (3 rooms)
    {
      kind: "room-mid",
      pts: [
        [915, 149], [967, 149], [967, 191], [1012, 191],
        [1012, 215], [998, 215], [998, 261], [1012, 261],
        [1012, 352], [915, 352],
      ],
    },
    { kind: "room-mid", pts: [[893, 352], [1012, 352], [1012, 555], [893, 555]] },
    { kind: "stair-beige", pts: [[893, 555], [1012, 555], [1012, 662], [893, 662]] },

    // Left column (5 rooms)
    { kind: "room-warm", pts: [[91, 221], [271, 221], [271, 285], [91, 285]] },
    { kind: "room-warm", pts: [[91, 285], [271, 285], [271, 359], [91, 359]] },
    { kind: "room-warm", pts: [[91, 359], [271, 359], [271, 482], [91, 482]] },
    { kind: "room-warm", pts: [[91, 482], [141, 482], [141, 582], [12, 582], [12, 497], [91, 497]] },
    { kind: "room-warm", pts: [[141, 482], [271, 482], [271, 582], [141, 582]] },

    // Central island: blue atrium (merged top-left and mid-left curved bays)
    {
      kind: "atrium-blue",
      pts: [
        ...arcPoints(403, 255, 34, Math.PI, Math.PI * 1.5, 14),
        [593, 221],
        [593, 451],
        [488, 451],
        [488, 469],
        [369, 469],
        ...arcPoints(403, 386, 34, Math.PI, Math.PI * 1.5, 14),
        [427, 352],
        [427, 297],
        [369, 297],
      ],
    },
    { kind: "room-soft", pts: [[369, 469], [488, 469], [488, 587], [369, 587]] },
    { kind: "room-soft", pts: [[488, 451], [593, 451], [593, 587], [488, 587]] },

    // Right island (2 stacked rooms)
    { kind: "room-soft", pts: [[683, 258], [820, 258], [820, 359], [683, 359]] },
    { kind: "room-soft", pts: [[702, 359], [820, 359], [820, 482], [702, 482]] },

    // Bottom row (4 rooms)
    { kind: "room-mid", pts: [[12, 662], [141, 662], [141, 768], [12, 768]] },
    { kind: "room-mid", pts: [[141, 662], [294, 662], [294, 768], [141, 768]] },
    {
      kind: "room-light",
      pts: [
        [294, 662], [510, 662], [510, 768],
        [376, 768], [376, 760], [357, 760], [357, 768],
        [294, 768],
      ],
    },
    { kind: "room-mid", pts: [[510, 662], [683, 662], [683, 760], [605, 760], [605, 768], [510, 768]] },
  ];

  // 8 Corridor Zones (exact partition of the walkable corridor network)
  const ZONES = [
    {
      id: "zone-1",
      name: "Zone 1",
      swatch: "#38bdf8",
      light: "#cfeaf8",
      dark: "#244359",
      labelPos: [104, 185],
      pts: [[12, 149], [369, 149], [369, 221], [12, 221]],
    },
    {
      id: "zone-2",
      name: "Zone 2",
      swatch: "#818cf8",
      light: "#dcdff9",
      dark: "#31355e",
      labelPos: [495, 185],
      pts: [[369, 149], [683, 149], [683, 221], [369, 221]],
    },
    {
      id: "zone-3",
      name: "Zone 3",
      swatch: "#2dd4bf",
      light: "#c8efe6",
      dark: "#1f4745",
      labelPos: [320, 410],
      pts: [
        [271, 221],
        ...arcPoints(403, 255, 34, Math.PI * 1.5, Math.PI, 14),
        [369, 297],
        [427, 297],
        [427, 352],
        ...arcPoints(403, 386, 34, Math.PI * 1.5, Math.PI, 14),
        [369, 582],
        [271, 582],
      ],
    },
    {
      id: "zone-4",
      name: "Zone 4",
      swatch: "#f59e0b",
      light: "#f8e4b7",
      dark: "#544123",
      labelPos: [104, 622],
      pts: [[12, 582], [369, 582], [369, 662], [12, 662]],
    },
    {
      id: "zone-5",
      name: "Zone 5",
      swatch: "#fb7185",
      light: "#fad3dc",
      dark: "#562c38",
      labelPos: [495, 624],
      pts: [[369, 587], [683, 587], [683, 662], [369, 662]],
    },
    {
      id: "zone-6",
      name: "Zone 6",
      swatch: "#c084fc",
      light: "#e8d3f9",
      dark: "#442c59",
      labelPos: [640, 410],
      pts: [[593, 221], [683, 221], [683, 359], [702, 359], [702, 482], [683, 482], [683, 587], [593, 587]],
    },
    {
      id: "zone-7",
      name: "Zone 7",
      swatch: "#84cc16",
      light: "#dcedc1",
      dark: "#354a24",
      labelPos: [842, 198],
      pts: [[683, 149], [915, 149], [915, 352], [893, 352], [893, 482], [820, 482], [820, 258], [683, 258]],
    },
    {
      id: "zone-8",
      name: "Zone 8",
      swatch: "#fb923c",
      light: "#fad8bc",
      dark: "#573722",
      labelPos: [786, 568],
      pts: [[683, 482], [893, 482], [893, 662], [683, 662]],
    },
  ];

  // Straight wall segments: [x1, y1, x2, y2, thickness]
  const EXT = 6.5;
  const INT = 4.6;

  const WALLS = [
    // --- Exterior Perimeter ---
    [12, 18, 659, 18, EXT],
    [729, 18, 1012, 18, EXT],
    [1012, 18, 1012, 215, EXT],
    [1012, 215, 998, 215, EXT],
    [998, 215, 998, 261, EXT],
    [998, 261, 1012, 261, EXT],
    [1012, 261, 1012, 662, EXT],
    [1012, 662, 683, 662, EXT],
    [683, 662, 683, 760, EXT],
    [683, 760, 605, 760, EXT],
    [605, 760, 605, 768, EXT],
    [605, 768, 376, 768, EXT],
    [376, 768, 376, 760, EXT],
    [376, 760, 357, 760, EXT],
    [357, 760, 357, 768, EXT],
    [357, 768, 12, 768, EXT],
    [12, 768, 12, 497, EXT],
    [12, 497, 91, 497, EXT],
    [91, 497, 91, 221, EXT],
    [91, 221, 12, 221, EXT],
    [12, 221, 12, 18, EXT],

    // --- Top row vertical dividers ---
    [141, 18, 141, 149, INT],
    [244, 18, 244, 149, INT],
    [435, 18, 435, 149, INT],
    [620, 18, 620, 149, INT],
    [785, 18, 785, 149, INT],
    [915, 18, 915, 149, INT],

    // --- Top corridor wall (y = 149) with 6 doors ---
    [12, 149, 87, 149, INT],
    [121, 149, 191, 149, INT],
    [224, 149, 372, 149, INT],
    [408, 149, 540, 149, INT],
    [576, 149, 684, 149, INT],
    [718, 149, 839, 149, INT],
    [873, 149, 967, 149, INT],

    // --- Far-right top-room step & right wing ---
    [967, 149, 967, 155, INT],
    [967, 187, 967, 191, INT],
    [967, 191, 1012, 191, INT],
    [915, 149, 915, 252, INT],
    [915, 286, 915, 352, INT],
    [893, 352, 1012, 352, INT],
    [893, 352, 893, 487, INT],
    [893, 521, 893, 600, INT],
    [893, 633, 893, 662, INT],
    [893, 555, 1012, 555, INT],

    // --- Left wing interior walls ---
    [91, 221, 202, 221, INT],
    [235, 221, 271, 221, INT],
    [91, 285, 271, 285, INT],
    [91, 359, 271, 359, INT],
    [91, 482, 271, 482, INT],
    [141, 482, 141, 582, INT],
    [271, 221, 271, 299, INT],
    [271, 331, 271, 402, INT],
    [271, 434, 271, 522, INT],
    [271, 554, 271, 582, INT],
    [12, 582, 80, 582, INT],
    [112, 582, 176, 582, INT],
    [209, 582, 271, 582, INT],

    // --- Central island walls ---
    [403, 221, 497, 221, INT],
    [531, 221, 593, 221, INT],
    [369, 255, 369, 297, INT],
    [369, 297, 427, 297, INT],
    [427, 297, 427, 352, INT],
    [403, 352, 476, 352, INT],
    [369, 386, 369, 587, INT],
    [369, 469, 441, 469, INT],
    [472, 469, 488, 469, INT],
    [488, 451, 593, 451, INT],
    [488, 451, 488, 587, INT],
    [593, 221, 593, 258, INT],
    [593, 292, 593, 526, INT],
    [593, 560, 593, 587, INT],
    [369, 587, 438, 587, INT],
    [470, 587, 593, 587, INT],

    // --- Right island walls ---
    [683, 258, 759, 258, INT],
    [793, 258, 820, 258, INT],
    [683, 258, 683, 359, INT],
    [683, 359, 820, 359, INT],
    [702, 359, 702, 376, INT],
    [702, 407, 702, 482, INT],
    [820, 258, 820, 379, INT],
    [820, 411, 820, 482, INT],
    [702, 482, 820, 482, INT],

    // --- Bottom row walls ---
    [12, 662, 27, 662, INT],
    [60, 662, 203, 662, INT],
    [237, 662, 326, 662, INT],
    [360, 662, 552, 662, INT],
    [585, 662, 683, 662, INT],
    [141, 662, 141, 768, INT],
    [294, 662, 294, 768, INT],
    [510, 662, 510, 768, INT],
  ];

  const CURVED_WALLS = [
    { cx: 403, cy: 255, r: 34, a0: Math.PI, a1: Math.PI * 1.5, thickness: INT },
    { cx: 403, cy: 386, r: 34, a0: Math.PI, a1: Math.PI * 1.5, thickness: INT },
  ];

  const DOORS = [
    { x1: 87, y1: 149, x2: 121, y2: 149, hinge: 0, swing: -1 },
    { x1: 191, y1: 149, x2: 224, y2: 149, hinge: 0, swing: -1 },
    { x1: 372, y1: 149, x2: 408, y2: 149, hinge: 0, swing: -1 },
    { x1: 540, y1: 149, x2: 576, y2: 149, hinge: 0, swing: -1 },
    { x1: 684, y1: 149, x2: 718, y2: 149, hinge: 0, swing: -1 },
    { x1: 839, y1: 149, x2: 873, y2: 149, hinge: 0, swing: -1 },
    { x1: 967, y1: 155, x2: 967, y2: 187, hinge: 1, swing: 1 },
    { x1: 915, y1: 252, x2: 915, y2: 286, hinge: 0, swing: -1 },
    { x1: 893, y1: 487, x2: 893, y2: 521, hinge: 0, swing: -1 },
    { x1: 893, y1: 600, x2: 893, y2: 633, hinge: 0, swing: 1, type: "threshold" },
    { x1: 202, y1: 221, x2: 235, y2: 221, hinge: 0, swing: -1 },
    { x1: 271, y1: 299, x2: 271, y2: 331, hinge: 0, swing: -1 },
    { x1: 271, y1: 402, x2: 271, y2: 434, hinge: 0, swing: -1 },
    { x1: 80, y1: 582, x2: 112, y2: 582, hinge: 0, swing: -1 },
    { x1: 176, y1: 582, x2: 209, y2: 582, hinge: 0, swing: -1 },
    { x1: 497, y1: 221, x2: 531, y2: 221, hinge: 0, swing: -1 },
    { x1: 593, y1: 258, x2: 593, y2: 292, hinge: 0, swing: -1 },
    { x1: 441, y1: 469, x2: 472, y2: 469, hinge: 0, swing: -1 },
    { x1: 438, y1: 587, x2: 470, y2: 587, hinge: 0, swing: -1 },
    { x1: 593, y1: 526, x2: 593, y2: 560, hinge: 0, swing: -1 },
    { x1: 759, y1: 258, x2: 793, y2: 258, hinge: 0, swing: -1 },
    { x1: 702, y1: 376, x2: 702, y2: 407, hinge: 1, swing: -1 },
    { x1: 820, y1: 379, x2: 820, y2: 411, hinge: 1, swing: -1 },
    { x1: 27, y1: 662, x2: 60, y2: 662, hinge: 0, swing: -1 },
    { x1: 203, y1: 662, x2: 237, y2: 662, hinge: 0, swing: -1 },
    { x1: 326, y1: 662, x2: 360, y2: 662, hinge: 0, swing: -1 },
    { x1: 552, y1: 662, x2: 585, y2: 662, hinge: 0, swing: -1 },
  ];

  const WINDOWS = [
    [659, 18, 729, 18, EXT],
    [271, 522, 271, 554, INT],
  ];

  const STAIRS = [
    { x: 24, y: 26, w: 105, h: 112, steps: 9, landingRatio: 0.34, dir: "up" },
    { x: 907, y: 572, w: 94, h: 80, steps: 9, landingRatio: 0.16, dir: "right" },
  ];

  const PALETTES = {
    light: {
      bg: [0.945, 0.941, 0.925],
      gridMinor: [0.89, 0.882, 0.86],
      corridor: "#f1d8b0",
      "stair-blue": "#d4dde8",
      "atrium-blue": "#dceaf7",
      "room-warm": "#f3e5c7",
      "room-light": "#f7ebd1",
      "room-mid": "#eedec0",
      "room-soft": "#ece2ce",
      "stair-beige": "#f1d8b0",
      wall2d: "#141414",
      doorLeaf2d: "#9c8f7a",
      doorArc2d: "#a59b8a",
      doorFrame2d: "#d4cec2",
      windowBg2d: "#eef6fc",
      windowStroke2d: "#6f8191",
      stairFill2d: "#eceef0",
      stairStroke2d: "#b7bec7",
      exitColor2d: "#0f9d58",
      exitGlow2d: "#34d399",
      warnColor2d: "#d97706",
      warnGlow2d: "#fbbf24",
      userColor2d: "#2563eb",
      wallSide: [0.95, 0.945, 0.93],
      wallSideExt: [0.88, 0.87, 0.85],
      wallTop: [0.16, 0.17, 0.19],
      plinth: [0.83, 0.81, 0.77],
      doorWood: [0.68, 0.50, 0.34],
      doorFrame3d: [0.42, 0.35, 0.28],
      glass: [0.66, 0.84, 0.96],
      stair3d: [0.89, 0.90, 0.92],
      stairRiser: [0.78, 0.80, 0.83],
      exitPad3d: [0.09, 0.72, 0.41],
      exitActive3d: [0.12, 0.90, 0.50],
      route3d: [0.06, 0.78, 0.44],
      routePulse3d: [0.58, 1.0, 0.76],
      routeWarn3d: [0.92, 0.54, 0.06],
      routeWarnPulse3d: [1.0, 0.90, 0.52],
      fireOuter3d: [0.95, 0.24, 0.08],
      fireInner3d: [1.0, 0.82, 0.16],
      fireZone3d: [0.88, 0.18, 0.10],
      userPin3d: [0.18, 0.49, 0.96],
      sky: [0.96, 0.97, 0.99],
      ground: [0.88, 0.85, 0.80],
    },
    dark: {
      bg: [0.078, 0.090, 0.110],
      gridMinor: [0.125, 0.145, 0.180],
      corridor: "#544838",
      "stair-blue": "#2b3b4e",
      "atrium-blue": "#263d55",
      "room-warm": "#463f35",
      "room-light": "#4d453a",
      "room-mid": "#413a31",
      "room-soft": "#3d3a34",
      "stair-beige": "#544838",
      wall2d: "#e8ecf2",
      doorLeaf2d: "#b5a68e",
      doorArc2d: "#7d776d",
      doorFrame2d: "#565d68",
      windowBg2d: "#36536e",
      windowStroke2d: "#8ab8de",
      stairFill2d: "#323946",
      stairStroke2d: "#556173",
      exitColor2d: "#2cd67d",
      exitGlow2d: "#6ee7b7",
      warnColor2d: "#f59e0b",
      warnGlow2d: "#fde047",
      userColor2d: "#60a5fa",
      wallSide: [0.27, 0.30, 0.36],
      wallSideExt: [0.21, 0.24, 0.29],
      wallTop: [0.86, 0.89, 0.94],
      plinth: [0.13, 0.15, 0.19],
      doorWood: [0.64, 0.46, 0.30],
      doorFrame3d: [0.36, 0.32, 0.28],
      glass: [0.42, 0.72, 0.95],
      stair3d: [0.38, 0.42, 0.48],
      stairRiser: [0.28, 0.31, 0.37],
      exitPad3d: [0.12, 0.76, 0.44],
      exitActive3d: [0.22, 0.96, 0.58],
      route3d: [0.16, 0.88, 0.52],
      routePulse3d: [0.68, 1.0, 0.84],
      routeWarn3d: [0.98, 0.64, 0.12],
      routeWarnPulse3d: [1.0, 0.94, 0.60],
      fireOuter3d: [1.0, 0.30, 0.12],
      fireInner3d: [1.0, 0.86, 0.24],
      fireZone3d: [0.95, 0.24, 0.14],
      userPin3d: [0.38, 0.66, 1.0],
      sky: [0.20, 0.25, 0.34],
      ground: [0.12, 0.13, 0.16],
    },
  };

  function hexToRgb01(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function isDarkScheme() {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const content = meta ? meta.content.trim() : "light dark";
    if (content === "dark") return true;
    if (content === "light") return false;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function currentPalette() {
    return isDarkScheme() ? PALETTES.dark : PALETTES.light;
  }

  // --------------------------------------------------------------------------
  // 2. ORTHOGONAL CORRIDOR-CENTERLINE SHORTEST-PATH ENGINE (Straight lines only)
  // --------------------------------------------------------------------------
  // Exact corridor centerlines:
  //   North Corridor:      y = 185  (between y=149 and y=221)
  //   South Corridor:      y = 620  (between y=582..587 and y=662, aligned with Exit 2)
  //   West Corridor:       x = 320  (between x=271 and x=369)
  //   Inner-East Corridor: x = 642  (between x=593 and x=683..702)
  //   Outer-East Corridor: x = 856  (between x=820 and x=893..915)
  const CORR_Y_N = 185;
  const CORR_Y_S = 620;
  const CORR_X_W = 320;
  const CORR_X_M = 642;
  const CORR_X_E = 856;

  // Orthogonal corridor centerline segments: [x1, y1, x2, y2]
  const CORRIDOR_SPINES = [
    [24, CORR_Y_N, 904, CORR_Y_N],   // North Corridor centerline
    [24, CORR_Y_S, 856, CORR_Y_S],   // South Corridor centerline
    [CORR_X_W, CORR_Y_N, CORR_X_W, CORR_Y_S], // West Corridor centerline
    [CORR_X_M, CORR_Y_N, CORR_X_M, CORR_Y_S], // Inner-East Corridor centerline
    [CORR_X_E, CORR_Y_N, CORR_X_E, CORR_Y_S], // Outer-East Corridor centerline
  ];

  // Orthogonal room-to-corridor connections (every door connects straight out to centerline)
  // Each entry: [ax, ay, bx, by] (always strictly horizontal or vertical)
  const STATIC_BRANCHES = [
    // Exit 1 (North-West Stairs) straight off North Corridor centerline
    [104, CORR_Y_N, 104, 122],
    // Exit 2 (South-East Stairs) straight off South Corridor centerline
    [CORR_X_E, CORR_Y_S, 916, CORR_Y_S],

    // Top Row Rooms 1..5 -> straight down through doorway to North Corridor centerline
    [208, 84, 208, CORR_Y_N],
    [390, 84, 390, CORR_Y_N],
    [558, 84, 558, CORR_Y_N],
    [701, 84, 701, CORR_Y_N],
    [856, 84, 856, CORR_Y_N],

    // Top Row Room 6 (Far-East) -> through vertical door (967,171) -> Far-East Upper Room -> door (915,269) -> Outer-East centerline
    [988, 84, 988, 171],
    [988, 171, 941, 171],
    [941, 171, 941, 269],
    [941, 269, CORR_X_E, 269],

    // Far-East Middle Room -> straight left through door (893,504) to Outer-East centerline
    [952, 504, CORR_X_E, 504],

    // Left Wing Rooms 1..5
    [218, 253, 218, CORR_Y_N],       // West Room 1 -> up to North Corridor
    [180, 315, CORR_X_W, 315],       // West Room 2 -> right to West Corridor
    [180, 418, CORR_X_W, 418],       // West Room 3 -> right to West Corridor
    [96, 540, 96, CORR_Y_S],         // West Room 4 (Lower-Left) -> down to South Corridor
    [96, 540, 116, 540],             // Upper-right notch anchor inside West Room 4
    [116, 540, 116, 492],
    [192, 532, 192, CORR_Y_S],       // West Room 5 (Lower-Right) -> down to South Corridor

    // Central Island: Central Hall (internal orthogonal spine avoiding stub wall [403..476, 352])
    [514, CORR_Y_N, 514, 410],       // North door (514,221) straight into Central Hall
    [514, 275, CORR_X_M, 275],       // East door (593,275) straight to Inner-East Corridor
    [514, 410, 455, 410],            // Internal turn to reach Lower-Left interior door
    [455, 410, 455, CORR_Y_S],       // Straight through interior door (441..472) & south door (438..470) to South Corridor

    // Central Island: Lower-Right Room -> straight right through door (593,543) to Inner-East centerline
    [540, 543, CORR_X_M, 543],

    // Right Island Upper Room -> straight up through door (776,258) to North Corridor centerline
    [776, 308, 776, CORR_Y_N],

    // Right Island Lower Room (aligned across West door 376..407 & East door 379..411)
    [CORR_X_M, 393, CORR_X_E, 393],

    // Bottom Row Rooms 1..4 -> straight up through doorways to South Corridor centerline
    [44, 715, 44, CORR_Y_S],
    [220, 715, 220, CORR_Y_S],
    [343, 715, 343, CORR_Y_S],
    [568, 712, 568, CORR_Y_S],
  ];

  // Precomputed obstacle segments (walls + windows + curved wall chords) for line-of-sight checks
  const OBSTACLE_SEGS = [];
  function buildObstacleSegments() {
    OBSTACLE_SEGS.length = 0;
    for (const [x1, y1, x2, y2] of WALLS) OBSTACLE_SEGS.push([x1, y1, x2, y2]);
    for (const [x1, y1, x2, y2] of WINDOWS) OBSTACLE_SEGS.push([x1, y1, x2, y2]);
    for (const cw of CURVED_WALLS) {
      const pts = arcPoints(cw.cx, cw.cy, cw.r, cw.a0, cw.a1, 14);
      for (let i = 0; i < pts.length - 1; i++) {
        OBSTACLE_SEGS.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]);
      }
    }
  }

  function pointInPolygon(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function distPointToSegSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-8) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    return (px - cx) * (px - cx) + (py - cy) * (py - cy);
  }

  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const eps = 1e-6;
    function orient(px, py, qx, qy, rx, ry) {
      return (qx - px) * (ry - py) - (qy - py) * (rx - px);
    }
    const o1 = orient(ax, ay, bx, by, cx, cy);
    const o2 = orient(ax, ay, bx, by, dx, dy);
    const o3 = orient(cx, cy, dx, dy, ax, ay);
    const o4 = orient(cx, cy, dx, dy, bx, by);
    if (o1 * o2 < -eps && o3 * o4 < -eps) return true;
    // Check endpoint proximity to wall segment (avoid skimming right on top of a wall)
    const minEnd = Math.min(
      distPointToSegSq(cx, cy, ax, ay, bx, by),
      distPointToSegSq(dx, dy, ax, ay, bx, by)
    );
    return minEnd < 6.0; // within ~2.4px of a wall
  }

  // Verify an orthogonal straight segment stays inside building and never crosses any wall
  function orthoSegmentClear(ax, ay, bx, by) {
    const dist = Math.hypot(bx - ax, by - ay);
    if (dist < 0.5) return true;
    const midX = (ax + bx) * 0.5;
    const midY = (ay + by) * 0.5;
    if (!pointInPolygon(midX, midY, OUTER_FOOTPRINT)) return false;
    for (let i = 0; i < OBSTACLE_SEGS.length; i++) {
      const s = OBSTACLE_SEGS[i];
      if (segmentsIntersect(ax, ay, bx, by, s[0], s[1], s[2], s[3])) return false;
    }
    return true;
  }

  // Prebuilt base orthogonal graph (all corridor spines + room branches split at every intersection)
  let baseGraph = null;

  function buildOrthogonalGraph(extraSegments = []) {
    const segs = [...CORRIDOR_SPINES, ...STATIC_BRANCHES, ...extraSegments];
    const nodes = [];
    const nodeMap = new Map();

    function getNodeId(x, y) {
      const rx = Math.round(x * 10) / 10;
      const ry = Math.round(y * 10) / 10;
      const key = `${rx},${ry}`;
      if (nodeMap.has(key)) return nodeMap.get(key);
      const id = nodes.length;
      nodes.push([rx, ry]);
      nodeMap.set(key, id);
      return id;
    }

    // Collect split points along each orthogonal segment (endpoints + all T/cross intersections)
    const segPoints = segs.map(([x1, y1, x2, y2]) => [
      [x1, y1],
      [x2, y2],
    ]);

    for (let i = 0; i < segs.length; i++) {
      const [ax1, ay1, ax2, ay2] = segs[i];
      const aHoriz = Math.abs(ay1 - ay2) < 1e-4;
      const aMinX = Math.min(ax1, ax2) - 0.5, aMaxX = Math.max(ax1, ax2) + 0.5;
      const aMinY = Math.min(ay1, ay2) - 0.5, aMaxY = Math.max(ay1, ay2) + 0.5;

      for (let j = i + 1; j < segs.length; j++) {
        const [bx1, by1, bx2, by2] = segs[j];
        const bHoriz = Math.abs(by1 - by2) < 1e-4;
        const bMinX = Math.min(bx1, bx2) - 0.5, bMaxX = Math.max(bx1, bx2) + 0.5;
        const bMinY = Math.min(by1, by2) - 0.5, bMaxY = Math.max(by1, by2) + 0.5;

        if (aHoriz !== bHoriz) {
          const ix = aHoriz ? bx1 : ax1;
          const iy = aHoriz ? ay1 : by1;
          if (ix >= aMinX && ix <= aMaxX && iy >= aMinY && iy <= aMaxY &&
              ix >= bMinX && ix <= bMaxX && iy >= bMinY && iy <= bMaxY) {
            segPoints[i].push([ix, iy]);
            segPoints[j].push([ix, iy]);
          }
        } else if (aHoriz && Math.abs(ay1 - by1) < 0.5) {
          // Collinear horizontal overlap: share overlapping endpoints
          if (bx1 >= aMinX && bx1 <= aMaxX) segPoints[i].push([bx1, ay1]);
          if (bx2 >= aMinX && bx2 <= aMaxX) segPoints[i].push([bx2, ay1]);
          if (ax1 >= bMinX && ax1 <= bMaxX) segPoints[j].push([ax1, by1]);
          if (ax2 >= bMinX && ax2 <= bMaxX) segPoints[j].push([ax2, by1]);
        } else if (!aHoriz && Math.abs(ax1 - bx1) < 0.5) {
          // Collinear vertical overlap
          if (by1 >= aMinY && by1 <= aMaxY) segPoints[i].push([ax1, by1]);
          if (by2 >= aMinY && by2 <= aMaxY) segPoints[i].push([ax1, by2]);
          if (ay1 >= bMinY && ay1 <= bMaxY) segPoints[j].push([bx1, ay1]);
          if (ay2 >= bMinY && ay2 <= bMaxY) segPoints[j].push([bx1, ay2]);
        }
      }
    }

    const adj = [];
    function addEdge(u, v, w) {
      if (u === v) return;
      while (adj.length <= Math.max(u, v)) adj.push([]);
      adj[u].push([v, w]);
      adj[v].push([u, w]);
    }

    for (let i = 0; i < segs.length; i++) {
      const [x1, y1, x2, y2] = segs[i];
      const horiz = Math.abs(y1 - y2) < 1e-4;
      const pts = segPoints[i];
      pts.sort((p, q) => (horiz ? p[0] - q[0] : p[1] - q[1]));
      let prevId = getNodeId(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) {
        const curId = getNodeId(pts[k][0], pts[k][1]);
        if (curId !== prevId) {
          const [px, py] = nodes[prevId];
          const [cx, cy] = nodes[curId];
          addEdge(prevId, curId, Math.hypot(cx - px, cy - py));
          prevId = curId;
        }
      }
    }

    return { nodes, adj, getNodeId };
  }

  function buildNavigationGrid() {
    buildObstacleSegments();
    baseGraph = buildOrthogonalGraph();
  }

  // Find which room contains (px, py), or -1 if in a corridor
  function findContainingRoom(px, py) {
    for (let i = 0; i < ROOMS.length; i++) {
      if (pointInPolygon(px, py, ROOMS[i].pts)) return i;
    }
    return -1;
  }

  // Generate strictly orthogonal wall-free connectors from user (sx,sy):
  // - In a corridor: ONLY perpendicular straight projections onto corridor centerlines
  //   so travel down any corridor ALWAYS stays dead-center!
  // - Inside a room: orthogonal connectors strictly to anchors inside that room,
  //   which then exit perpendicularly through its doorway onto the corridor centerline.
  function buildStartConnectors(sx, sy) {
    const extra = [];
    const roomIdx = findContainingRoom(sx, sy);

    if (roomIdx === -1) {
      // User is in a corridor: snap perpendicularly to the NEAREST corridor centerline
      // so all corridor travel stays strictly along the center of every corridor!
      const projections = [];
      for (const [x1, y1, x2, y2] of CORRIDOR_SPINES) {
        const horiz = Math.abs(y1 - y2) < 1e-4;
        if (horiz) {
          const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
          if (sx >= minX && sx <= maxX && orthoSegmentClear(sx, sy, sx, y1)) {
            projections.push({ seg: [sx, sy, sx, y1], dist: Math.abs(sy - y1) });
          }
        } else {
          const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
          if (sy >= minY && sy <= maxY && orthoSegmentClear(sx, sy, x1, sy)) {
            projections.push({ seg: [sx, sy, x1, sy], dist: Math.abs(sx - x1) });
          }
        }
      }
      if (projections.length > 0) {
        projections.sort((a, b) => a.dist - b.dist);
        const minDist = projections[0].dist;
        for (const p of projections) {
          if (p.dist <= minDist + 2) extra.push(p.seg);
        }
        return extra;
      }
      // Fallback for extreme corridor corners (e.g. far-west past x=24): short L to nearest spine end
      for (const [x1, y1, x2, y2] of CORRIDOR_SPINES) {
        for (const [tx, ty] of [[x1, y1], [x2, y2]]) {
          if (Math.hypot(tx - sx, ty - sy) > 120) continue;
          if (orthoSegmentClear(sx, sy, tx, sy) && orthoSegmentClear(tx, sy, tx, ty)) {
            extra.push([sx, sy, tx, sy], [tx, sy, tx, ty]);
          }
          if (orthoSegmentClear(sx, sy, sx, ty) && orthoSegmentClear(sx, ty, tx, ty)) {
            extra.push([sx, sy, sx, ty], [sx, ty, tx, ty]);
          }
        }
      }
      return extra;
    }

    // User is inside ROOMS[roomIdx]: connect orthogonally ONLY to static branch points/segments inside this room
    const roomPoly = ROOMS[roomIdx].pts;
    const roomAnchors = [];
    const seen = new Set();
    function addAnchor(ax, ay) {
      const key = `${ax},${ay}`;
      if (seen.has(key)) return;
      seen.add(key);
      roomAnchors.push([ax, ay]);
    }

    // Include exit point if user is already inside an exit stair room
    for (const ex of EXITS) {
      if (pointInPolygon(ex.x, ex.y, roomPoly)) addAnchor(ex.x, ex.y);
    }

    for (const [x1, y1, x2, y2] of STATIC_BRANCHES) {
      if (pointInPolygon(x1, y1, roomPoly)) addAnchor(x1, y1);
      if (pointInPolygon(x2, y2, roomPoly)) addAnchor(x2, y2);

      // Direct perpendicular hit onto an interior branch segment inside the same room
      const horiz = Math.abs(y1 - y2) < 1e-4;
      if (horiz) {
        const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
        if (sx >= minX && sx <= maxX && pointInPolygon(sx, y1, roomPoly) && orthoSegmentClear(sx, sy, sx, y1)) {
          extra.push([sx, sy, sx, y1]);
        }
      } else {
        const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
        if (sy >= minY && sy <= maxY && pointInPolygon(x1, sy, roomPoly) && orthoSegmentClear(sx, sy, x1, sy)) {
          extra.push([sx, sy, x1, sy]);
        }
      }
    }

    // Clean 2-segment orthogonal L-connectors inside the same room to its branch anchor(s)
    for (const [tx, ty] of roomAnchors) {
      if (pointInPolygon(tx, sy, roomPoly) && orthoSegmentClear(sx, sy, tx, sy) && orthoSegmentClear(tx, sy, tx, ty)) {
        extra.push([sx, sy, tx, sy], [tx, sy, tx, ty]);
      }
      if (pointInPolygon(sx, ty, roomPoly) && orthoSegmentClear(sx, sy, sx, ty) && orthoSegmentClear(sx, ty, tx, ty)) {
        extra.push([sx, sy, sx, ty], [sx, ty, tx, ty]);
      }
    }

    return extra;
  }

  function simplifyCollinear(pts) {
    if (pts.length <= 2) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = out[out.length - 1];
      const b = pts[i];
      const c = pts[i + 1];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.25) continue;
      const sameX = Math.abs(a[0] - b[0]) < 0.25 && Math.abs(b[0] - c[0]) < 0.25;
      const sameY = Math.abs(a[1] - b[1]) < 0.25 && Math.abs(b[1] - c[1]) < 0.25;
      if (!sameX && !sameY) out.push(b);
    }
    const last = pts[pts.length - 1];
    const prev = out[out.length - 1];
    if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) >= 0.25) {
      out.push(last);
    }
    return out;
  }

  function pathLengthPx(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    return total;
  }

  // Fire hazard model: direct flame, surrounding smoke/heat spread, and regional cluster radii
  function fireRadii(density) {
    const d = Math.max(0.1, Math.min(1.0, density / 100));
    return {
      maxR: 46 + 74 * d,    // Direct flame/heat zone: 53px (10%) -> 120px (100%)
      coreR: 18 + 26 * d,   // Intense core: 20px (10%) -> 44px (100%)
      smokeR: 170 + 180 * d, // Surrounding smoke & heat spread: 188px -> 350px
      zoneR: 270 + 170 * d,  // Regional fire-zone awareness: 287px -> 440px
    };
  }

  // Strict wall-crossing check (no endpoint proximity padding) for fire shielding
  function wallBlocksRay(ax, ay, bx, by) {
    const eps = 1e-6;
    function orient(px, py, qx, qy, rx, ry) {
      return (qx - px) * (ry - py) - (qy - py) * (rx - px);
    }
    for (let i = 0; i < OBSTACLE_SEGS.length; i++) {
      const [cx, cy, dx, dy] = OBSTACLE_SEGS[i];
      const o1 = orient(ax, ay, bx, by, cx, cy);
      const o2 = orient(ax, ay, bx, by, dx, dy);
      const o3 = orient(cx, cy, dx, dy, ax, ay);
      const o4 = orient(cx, cy, dx, dy, bx, by);
      if (o1 * o2 < -eps && o3 * o4 < -eps) return true;
    }
    return false;
  }

  // Instantaneous hazard at point (px, py): combines direct flame/heat, surrounding
  // smoke & thermal spread, and nonlinear compounding when multiple fires cluster nearby
  function evaluatePointHazard(px, py, fires) {
    if (!fires || fires.length === 0) return { total: 0, direct: 0, surrounding: 0 };
    let direct = 0;
    let smoke = 0;
    let zoneWeight = 0;
    let zoneIntensity = 0;

    for (let i = 0; i < fires.length; i++) {
      const f = fires[i];
      const d = Math.max(0.1, Math.min(1.0, f.density / 100));
      const { maxR, coreR, smokeR, zoneR } = fireRadii(f.density);
      const dist = Math.hypot(px - f.x, py - f.y);
      if (dist >= zoneR) continue;

      const shielded = wallBlocksRay(f.x, f.y, px, py);

      // 1. Direct close-range flame & radiant heat
      if (dist < maxR) {
        const wallFactor = shielded ? 0.12 : 1.0;
        const falloff = Math.pow(1 - dist / maxR, 1.15);
        const coreBoost = dist < coreR ? 1.45 : 1.0;
        direct += f.density * falloff * coreBoost * wallFactor;
      }

      // 2. Surrounding smoke & heat plume (reaches beyond flames & seeps around walls)
      if (dist < smokeR) {
        const smokeWall = shielded ? 0.42 : 1.0;
        const sFalloff = Math.pow(1 - dist / smokeR, 1.45);
        smoke += f.density * 0.34 * sFalloff * smokeWall;
      }

      // 3. Regional surrounding fire load (tracks multi-fire density & entrapment risk)
      const zFalloff = Math.pow(1 - dist / zoneR, 1.25);
      const zWall = shielded ? 0.60 : 1.0;
      zoneWeight += zFalloff * zWall * (0.45 + 0.55 * d);
      zoneIntensity += f.density * 0.16 * zFalloff * zWall;
    }

    // Multiple active fires in the same surrounding zone compound smoke, heat & entrapment danger
    const clusterMult = 1 + 1.5 * Math.max(0, zoneWeight - 0.70);
    const surrounding = (smoke + zoneIntensity) * clusterMult;
    return { total: direct + surrounding, direct, surrounding };
  }

  // Integrated hazard breakdown along a straight edge (x1,y1)->(x2,y2)
  function evaluateSegmentHazard(x1, y1, x2, y2, fires) {
    if (!fires || fires.length === 0) return { total: 0, direct: 0, surrounding: 0 };
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 0.1) return { total: 0, direct: 0, surrounding: 0 };
    const steps = Math.max(2, Math.ceil(len / 8));
    const stepMeters = len / steps / PIXELS_PER_METER;
    let sumTotal = 0;
    let sumDirect = 0;
    let sumSurr = 0;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const mx = x1 + (x2 - x1) * t;
      const my = y1 + (y2 - y1) * t;
      const h = evaluatePointHazard(mx, my, fires);
      sumTotal += h.total * stepMeters;
      sumDirect += h.direct * stepMeters;
      sumSurr += h.surrounding * stepMeters;
    }
    return {
      total: sumTotal < 0.08 ? 0 : sumTotal,
      direct: sumDirect < 0.08 ? 0 : sumDirect,
      surrounding: sumSurr < 0.08 ? 0 : sumSurr,
    };
  }

  // Surrounding hazard around an exit's approach zone (amplified when multiple fires threaten that exit)
  function evaluateExitZoneHazard(exit, fires) {
    if (!fires || fires.length === 0) return 0;
    let load = 0;
    let heat = 0;
    for (let i = 0; i < fires.length; i++) {
      const f = fires[i];
      const d = Math.max(0.1, Math.min(1.0, f.density / 100));
      const exitR = 300 + 180 * d;
      const dist = Math.hypot(exit.x - f.x, exit.y - f.y);
      if (dist >= exitR) continue;
      const shielded = wallBlocksRay(f.x, f.y, exit.x, exit.y);
      const eWall = shielded ? 0.55 : 1.0;
      const ef = Math.pow(1 - dist / exitR, 1.25);
      load += ef * eWall * (0.45 + 0.55 * d);
      heat += f.density * ef * eWall;
    }
    if (heat < 0.05) return 0;
    const clusterMult = 1 + 1.55 * Math.max(0, load - 0.55);
    return heat * 1.65 * clusterMult;
  }

  // Active-fire travel exposure per meter discourages excessively long detours for negligible hazard gain
  const TRAVEL_EXPOSURE_PER_METER = 1.0;

  function isSaferOrShorter(hA, dA, hB, dB) {
    // Compare hazard cost first; if equal (e.g. both safe at 0), pick shorter distance
    if (Math.abs(hA - hB) > 0.05) return hA < hB;
    return dA < dB;
  }

  // Safety-first + Surrounding-Hazard Dijkstra on the orthogonal corridor-centerline graph:
  // 1. Always prefers a safe route (no direct flame and low surrounding smoke/exit-zone risk).
  // 2. When both exits face hazards, compares total risk including surrounding smoke,
  //    multi-fire cluster danger, and exit-zone conditions to pick the genuinely safer exit.
  function computeRoutesToExits(startPx, startPy, fires = state.fires) {
    let sx = Math.round(startPx * 10) / 10;
    let sy = Math.round(startPy * 10) / 10;

    const extra = buildStartConnectors(sx, sy);
    if (extra.length === 0) return null;

    const graph = buildOrthogonalGraph(extra);
    const startId = graph.getNodeId(sx, sy);
    const exitIds = EXITS.map((ex) => graph.getNodeId(ex.x, ex.y));
    const hasFires = Boolean(fires && fires.length > 0);

    const n = graph.nodes.length;
    // Precompute edge hazard once per undirected edge
    const weightedAdj = Array.from({ length: n }, () => []);
    for (let u = 0; u < n; u++) {
      const [ux, uy] = graph.nodes[u];
      const neighbors = graph.adj[u] || [];
      for (let k = 0; k < neighbors.length; k++) {
        const [v, lenPx] = neighbors[k];
        if (v < u) continue;
        const [vx, vy] = graph.nodes[v];
        const h = evaluateSegmentHazard(ux, uy, vx, vy, fires);
        const travelRisk = hasFires ? (lenPx / PIXELS_PER_METER) * TRAVEL_EXPOSURE_PER_METER : 0;
        const edgeCost = h.total + travelRisk;
        weightedAdj[u].push([v, lenPx, edgeCost, h.total, h.direct, h.surrounding]);
        weightedAdj[v].push([u, lenPx, edgeCost, h.total, h.direct, h.surrounding]);
      }
    }

    const bestCost = new Float64Array(n);
    const bestHaz = new Float64Array(n);
    const bestDirect = new Float64Array(n);
    const bestSurr = new Float64Array(n);
    const bestDist = new Float64Array(n);
    bestCost.fill(Infinity);
    bestHaz.fill(Infinity);
    bestDirect.fill(Infinity);
    bestSurr.fill(Infinity);
    bestDist.fill(Infinity);
    const prev = new Int32Array(n);
    prev.fill(-1);
    const visited = new Uint8Array(n);

    bestCost[startId] = 0;
    bestHaz[startId] = 0;
    bestDirect[startId] = 0;
    bestSurr[startId] = 0;
    bestDist[startId] = 0;

    for (let iter = 0; iter < n; iter++) {
      let u = -1;
      for (let i = 0; i < n; i++) {
        if (visited[i] || !Number.isFinite(bestCost[i])) continue;
        if (u === -1 || isSaferOrShorter(bestCost[i], bestDist[i], bestCost[u], bestDist[u])) {
          u = i;
        }
      }
      if (u === -1) break;
      visited[u] = 1;

      const edges = weightedAdj[u];
      for (let k = 0; k < edges.length; k++) {
        const [v, lenPx, edgeCost, haz, dir, surr] = edges[k];
        const nc = bestCost[u] + edgeCost;
        const nd = bestDist[u] + lenPx;
        if (isSaferOrShorter(nc, nd, bestCost[v], bestDist[v])) {
          bestCost[v] = nc;
          bestHaz[v] = bestHaz[u] + haz;
          bestDirect[v] = bestDirect[u] + dir;
          bestSurr[v] = bestSurr[u] + surr;
          bestDist[v] = nd;
          prev[v] = u;
        }
      }
    }

    const results = [];
    for (let e = 0; e < EXITS.length; e++) {
      const targetId = exitIds[e];
      if (!Number.isFinite(bestDist[targetId])) {
        results.push({
          exit: EXITS[e],
          reachable: false,
          path: [],
          lengthPx: Infinity,
          hazard: Infinity,
          directHazard: Infinity,
          surroundingHazard: Infinity,
          isDangerous: true,
        });
        continue;
      }
      const raw = [];
      let cur = targetId;
      while (cur !== -1) {
        raw.push(graph.nodes[cur]);
        cur = prev[cur];
      }
      raw.reverse();
      const cleaned = simplifyCollinear(raw);
      const exitZoneHaz = evaluateExitZoneHazard(EXITS[e], fires);
      const totalHaz = bestHaz[targetId] + exitZoneHaz;
      const directHaz = bestDirect[targetId];
      const surrHaz = bestSurr[targetId] + exitZoneHaz;
      const hazardVal = Math.round(totalHaz * 10) / 10;
      const isDangerous = directHaz > 0.25 || surrHaz > 150 || exitZoneHaz > 45;
      results.push({
        exit: EXITS[e],
        reachable: true,
        path: cleaned,
        lengthPx: pathLengthPx(cleaned),
        hazard: hazardVal,
        directHazard: Math.round(directHaz * 10) / 10,
        surroundingHazard: Math.round(surrHaz * 10) / 10,
        isDangerous,
      });
    }

    // 1. Reachable and safe exits strictly beat unreachable/hazardous exits.
    // 2. When both exits are hazardous: if hazards are comparable (within 20% or 40 pts),
    //    choose the shorter exit; otherwise balance hazard with evacuation travel exposure (4.0/m).
    // 3. When both exits are safe: choose lowest hazard, then shortest distance.
    results.sort((a, b) => {
      if (a.reachable !== b.reachable) return a.reachable ? -1 : 1;
      if (a.isDangerous !== b.isDangerous) return a.isDangerous ? 1 : -1;
      if (a.isDangerous && b.isDangerous) {
        const minH = Math.min(a.hazard, b.hazard);
        if (Math.abs(a.hazard - b.hazard) <= Math.max(40, minH * 0.20)) {
          return a.lengthPx - b.lengthPx;
        }
        const scoreA = a.hazard + (a.lengthPx / PIXELS_PER_METER) * 4.0;
        const scoreB = b.hazard + (b.lengthPx / PIXELS_PER_METER) * 4.0;
        if (Math.abs(scoreA - scoreB) > 0.05) return scoreA - scoreB;
        return a.lengthPx - b.lengthPx;
      }
      if (Math.abs(a.hazard - b.hazard) > 0.05) return a.hazard - b.hazard;
      return a.lengthPx - b.lengthPx;
    });

    const bothDangerous = results.every((r) => !r.reachable || r.isDangerous);
    return { start: [sx, sy], best: results[0], all: results, bothDangerous };
  }

  // --------------------------------------------------------------------------
  // 3. APPLICATION STATE
  // --------------------------------------------------------------------------
  const state = {
    mode: "2d",
    planRotated: false,
    rotationUserOverride: false,
    mobileSheet: null, // "path" | "zones" | "fire" | null
    wallHeightScale: 1.0,
    doorsOpen: true,
    doorAnim: 1.0,
    autoOrbit: false,
    preset: "iso",
    userLoc: null, // { x, y }
    routeResult: null, // { start, best, all, bothDangerous }
    fires: [], // [{ id, x, y, density }]
    nextFireId: 1,
    placingFire: false,
    fireDensity: 60,
    cam2d: { x: 0, y: 0, zoom: 1 },
    cam3d: { yaw: -0.62, pitch: 0.76, dist: 1.48, targetX: 0, targetZ: 0 },
    cam3dTarget: { yaw: -0.62, pitch: 0.76, dist: 1.48, targetX: 0, targetZ: 0 },
    lastVP: null,
    lastInvVP: null,
    pulsePhase: 0,
  };

  const PRESETS_3D = {
    iso: { yaw: -0.62, pitch: 0.76, dist: 1.48, targetX: 0, targetZ: 0 },
    persp: { yaw: 0.42, pitch: 0.54, dist: 1.24, targetX: 0.03, targetZ: 0.02 },
    top: { yaw: 0.0, pitch: 1.54, dist: 1.38, targetX: 0, targetZ: 0 },
  };

  // --------------------------------------------------------------------------
  // 4. 2D ARCHITECTURAL SVG RENDERER + ROUTE OVERLAY (Zero text, zero circles)
  // --------------------------------------------------------------------------
  const SVG_NS = "http://www.w3.org/2000/svg";
  const planSvg = document.getElementById("plan-svg");
  const planCamera = document.getElementById("plan-camera");
  const planRoot = document.getElementById("plan-root");
  const fireLayer = document.getElementById("plan-fire-layer");
  const routeLayer = document.getElementById("plan-route-layer");

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function ptsToStr(pts) {
    return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  }

  const ZONE_SAMPLE_STEP = 16;
  const ZONE_CORRIDOR_WIDTH_M = 3.6;
  const zoneSamplePoints = [];

  function buildZoneSamples() {
    zoneSamplePoints.length = 0;
    for (const z of ZONES) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [x, y] of z.pts) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
      const pts = [];
      for (let x = minX + ZONE_SAMPLE_STEP * 0.5; x < maxX; x += ZONE_SAMPLE_STEP) {
        for (let y = minY + ZONE_SAMPLE_STEP * 0.5; y < maxY; y += ZONE_SAMPLE_STEP) {
          if (pointInPolygon(x, y, z.pts)) pts.push([x, y]);
        }
      }
      zoneSamplePoints.push(pts);
    }
  }

  function computeZoneHazards(fires = state.fires) {
    const cellM = ZONE_SAMPLE_STEP / PIXELS_PER_METER;
    const cellWeight = (cellM * cellM) / ZONE_CORRIDOR_WIDTH_M;
    return ZONES.map((z, idx) => {
      if (!fires || fires.length === 0) return { zone: z, hazard: 0 };
      const pts = zoneSamplePoints[idx] || [];
      let sum = 0;
      for (let i = 0; i < pts.length; i++) {
        const h = evaluatePointHazard(pts[i][0], pts[i][1], fires);
        sum += h.total * cellWeight;
      }
      const val = sum < 0.08 ? 0 : Math.round(sum * 10) / 10;
      return { zone: z, hazard: val };
    });
  }

  const doorSvgNodes = [];
  const zoneSvgPolys = new Map();

  function render2DPlan() {
    const pal = currentPalette();
    const dark = isDarkScheme();
    planRoot.innerHTML = "";
    doorSvgNodes.length = 0;
    zoneSvgPolys.clear();

    // 1. Base footprint
    planRoot.appendChild(svgEl("polygon", { points: ptsToStr(OUTER_FOOTPRINT), fill: pal.corridor }));

    // 1b. Distinct colored corridor zones (Zone 1 - Zone 8)
    const zonesGroup = svgEl("g", { id: "plan-zones-group" });
    for (const z of ZONES) {
      const poly = svgEl("polygon", {
        class: "zone-poly",
        "data-zone-id": z.id,
        points: ptsToStr(z.pts),
        fill: dark ? z.dark : z.light,
        stroke: z.swatch,
        "stroke-width": 1.1,
        "stroke-opacity": dark ? 0.45 : 0.55,
      });
      zonesGroup.appendChild(poly);
      zoneSvgPolys.set(z.id, poly);
    }
    planRoot.appendChild(zonesGroup);

    // 2. Room fills
    const roomsGroup = svgEl("g");
    for (const room of ROOMS) {
      roomsGroup.appendChild(svgEl("polygon", { points: ptsToStr(room.pts), fill: pal[room.kind] }));
    }
    planRoot.appendChild(roomsGroup);

    // 3. Staircases
    const stairsGroup = svgEl("g");
    for (const st of STAIRS) {
      stairsGroup.appendChild(
        svgEl("rect", {
          x: st.x,
          y: st.y,
          width: st.w,
          height: st.h,
          fill: pal.stairFill2d,
          stroke: pal.stairStroke2d,
          "stroke-width": 1.3,
        })
      );
      if (st.dir === "up") {
        const flightH = st.h * (1 - st.landingRatio);
        const stepH = flightH / st.steps;
        for (let i = 1; i <= st.steps; i++) {
          const y = st.y + i * stepH;
          stairsGroup.appendChild(
            svgEl("line", {
              x1: st.x,
              y1: y,
              x2: st.x + st.w,
              y2: y,
              stroke: pal.stairStroke2d,
              "stroke-width": i === st.steps ? 1.5 : 1.0,
            })
          );
        }
      } else {
        const flightW = st.w * (1 - st.landingRatio);
        const stepW = flightW / st.steps;
        for (let i = 1; i <= st.steps; i++) {
          const x = st.x + i * stepW;
          stairsGroup.appendChild(
            svgEl("line", {
              x1: x,
              y1: st.y,
              x2: x,
              y2: st.y + st.h,
              stroke: pal.stairStroke2d,
              "stroke-width": i === st.steps ? 1.5 : 1.0,
            })
          );
        }
      }
    }
    planRoot.appendChild(stairsGroup);

    // 4. Doors
    const doorsGroup = svgEl("g");
    for (const d of DOORS) {
      doorsGroup.appendChild(
        svgEl("line", {
          x1: d.x1,
          y1: d.y1,
          x2: d.x2,
          y2: d.y2,
          stroke: pal.doorFrame2d,
          "stroke-width": d.type === "threshold" ? 6 : 4.2,
          "stroke-linecap": "butt",
        })
      );
      if (d.type === "threshold") {
        doorsGroup.appendChild(
          svgEl("line", {
            x1: d.x1,
            y1: d.y1,
            x2: d.x2,
            y2: d.y2,
            stroke: pal.windowBg2d,
            "stroke-width": 2.4,
          })
        );
        continue;
      }
      const arcPath = svgEl("path", {
        fill: "none",
        stroke: pal.doorArc2d,
        "stroke-width": 1.15,
        "stroke-dasharray": "3 2.5",
        opacity: 0.85,
      });
      const leafLine = svgEl("line", {
        stroke: pal.doorLeaf2d,
        "stroke-width": 2.2,
        "stroke-linecap": "round",
      });
      doorsGroup.appendChild(arcPath);
      doorsGroup.appendChild(leafLine);
      doorSvgNodes.push({ door: d, arcPath, leafLine });
    }
    planRoot.appendChild(doorsGroup);

    // 5. Straight & Curved Walls
    const wallsGroup = svgEl("g", {
      stroke: pal.wall2d,
      "stroke-linecap": "square",
      "stroke-linejoin": "miter",
      fill: "none",
    });
    for (const [x1, y1, x2, y2, w] of WALLS) {
      wallsGroup.appendChild(svgEl("line", { x1, y1, x2, y2, "stroke-width": w }));
    }
    for (const cw of CURVED_WALLS) {
      const xStart = cw.cx + Math.cos(cw.a0) * cw.r;
      const yStart = cw.cy + Math.sin(cw.a0) * cw.r;
      const xEnd = cw.cx + Math.cos(cw.a1) * cw.r;
      const yEnd = cw.cy + Math.sin(cw.a1) * cw.r;
      wallsGroup.appendChild(
        svgEl("path", {
          d: `M ${xStart.toFixed(2)} ${yStart.toFixed(2)} A ${cw.r} ${cw.r} 0 0 1 ${xEnd.toFixed(2)} ${yEnd.toFixed(2)}`,
          "stroke-width": cw.thickness,
          "stroke-linecap": "round",
        })
      );
    }
    planRoot.appendChild(wallsGroup);

    // 6. Windows
    const windowsGroup = svgEl("g");
    for (const [x1, y1, x2, y2, w] of WINDOWS) {
      windowsGroup.appendChild(
        svgEl("line", { x1, y1, x2, y2, stroke: pal.windowStroke2d, "stroke-width": w + 1.2 })
      );
      windowsGroup.appendChild(
        svgEl("line", { x1, y1, x2, y2, stroke: pal.windowBg2d, "stroke-width": Math.max(2.6, w - 1.6) })
      );
      windowsGroup.appendChild(
        svgEl("line", { x1, y1, x2, y2, stroke: pal.windowStroke2d, "stroke-width": 0.9 })
      );
    }
    planRoot.appendChild(windowsGroup);

    // 7. Subtle Zone Labels (Zone 1 - Zone 8; counter-rotated when plan is rotated 90°)
    const zoneLabelsGroup = svgEl("g", { id: "plan-zone-labels" });
    for (const z of ZONES) {
      const attrs = {
        x: z.labelPos[0],
        y: z.labelPos[1],
        class: "zone-label-2d",
        fill: dark ? "#f1f5f9" : "#1e293b",
        "fill-opacity": dark ? 0.72 : 0.65,
      };
      if (state.planRotated) {
        attrs.transform = `rotate(-90 ${z.labelPos[0]} ${z.labelPos[1]})`;
      }
      const lbl = svgEl("text", attrs);
      lbl.textContent = z.name;
      zoneLabelsGroup.appendChild(lbl);
    }
    planRoot.appendChild(zoneLabelsGroup);

    update2DDoors(state.doorAnim);
    render2DFires();
    render2DRouteOverlay();
  }

  function octagonPoints(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 8) + (i * Math.PI) / 4;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }

  function render2DFires() {
    fireLayer.innerHTML = "";
    for (const f of state.fires) {
      const d = f.density / 100;
      const { maxR, coreR } = fireRadii(f.density);

      // Soft diffused octagonal heat-hazard zone (no circle elements)
      fireLayer.appendChild(
        svgEl("polygon", {
          class: "fire-zone-visual",
          points: ptsToStr(octagonPoints(f.x, f.y, maxR * 0.92)),
          fill: "#ef4444",
          "fill-opacity": (0.10 + 0.18 * d).toFixed(2),
          filter: "url(#fire-blur)",
        })
      );

      // Core danger zone polygon
      fireLayer.appendChild(
        svgEl("polygon", {
          class: "fire-zone-visual",
          points: ptsToStr(octagonPoints(f.x, f.y, coreR)),
          fill: "#f97316",
          "fill-opacity": (0.22 + 0.24 * d).toFixed(2),
          stroke: "#dc2626",
          "stroke-width": 1.3,
          "stroke-dasharray": "4 3",
          "stroke-opacity": 0.72,
        })
      );

      // Crisp layered flame icon scaled by density (clickable to remove; stays upright when plan rotates)
      const s = 0.72 + 0.85 * d;
      const rotStr = state.planRotated ? " rotate(-90)" : "";
      const g = svgEl("g", {
        class: "fire-marker",
        "data-fire-id": f.id,
        transform: `translate(${f.x.toFixed(1)} ${f.y.toFixed(1)})${rotStr} scale(${s.toFixed(2)})`,
      });
      const titleEl = svgEl("title");
      titleEl.textContent = `Click to remove fire (${f.density}%)`;
      g.appendChild(titleEl);

      // Transparent hitbox covering both the flame icon and the top-right remove badge
      g.appendChild(
        svgEl("rect", {
          x: -15,
          y: -21,
          width: 34,
          height: 38,
          rx: 6,
          fill: "transparent",
        })
      );

      const animG = svgEl("g", { class: "fire-flame-group" });
      // Outer flame
      animG.appendChild(
        svgEl("path", {
          d: "M 0 -17 C 6 -9 12 -4 11 4 C 10 11 5 15 0 15 C -6 15 -11 11 -11 4 C -11 -3 -6 -7 -4 -12 C -2 -9 -2 -7 0 -17 Z",
          fill: "#dc2626",
          stroke: "#ffffff",
          "stroke-width": 1.4,
          "stroke-linejoin": "round",
        })
      );
      // Mid flame
      animG.appendChild(
        svgEl("path", {
          d: "M 0 -10 C 4 -4 7 0 6.5 5.5 C 6 10 3 12.5 0 12.5 C -3.5 12.5 -6.5 10 -6.5 5.5 C -6.5 1 -3 -3 0 -10 Z",
          fill: "#f97316",
        })
      );
      // Inner hot core
      animG.appendChild(
        svgEl("path", {
          d: "M 0 -3 C 2.2 1 3.6 3.6 3.2 6.8 C 2.8 9.2 1.4 10.6 0 10.6 C -1.6 10.6 -3.2 9.2 -3.2 6.8 C -3.2 4 -1.6 1 0 -3 Z",
          fill: "#fde047",
        })
      );
      g.appendChild(animG);

      // Hover-visible remove badge (rounded square + X, no circle elements)
      const badgeG = svgEl("g", { class: "fire-remove-badge" });
      badgeG.appendChild(
        svgEl("rect", {
          x: 5,
          y: -19,
          width: 11,
          height: 11,
          rx: 3,
          fill: "#181c24",
          stroke: "#ffffff",
          "stroke-width": 1.1,
        })
      );
      badgeG.appendChild(
        svgEl("path", {
          d: "M 8.2 -15.8 L 12.8 -11.2 M 12.8 -15.8 L 8.2 -11.2",
          stroke: "#ffffff",
          "stroke-width": 1.4,
          "stroke-linecap": "round",
        })
      );
      g.appendChild(badgeG);

      fireLayer.appendChild(g);
    }
  }

  function render2DRouteOverlay() {
    const pal = currentPalette();
    routeLayer.innerHTML = "";

    const activeExitId = state.routeResult && state.routeResult.best.reachable
      ? state.routeResult.best.exit.id
      : null;

    // 1. Two Exit Zone Beacons (clean rounded-square architectural exit pads, no circles/text)
    for (const ex of EXITS) {
      const isSelected = ex.id === activeExitId;
      const p = ex.pad;
      routeLayer.appendChild(
        svgEl("rect", {
          x: p.x,
          y: p.y,
          width: p.w,
          height: p.h,
          rx: 5,
          fill: pal.exitColor2d,
          "fill-opacity": isSelected ? 0.34 : 0.16,
          stroke: pal.exitColor2d,
          "stroke-width": isSelected ? 2.6 : 1.6,
        })
      );
      // Crisp directional exit chevron icon inside the pad
      const cx = ex.x;
      const cy = ex.y;
      const chevronD =
        ex.id === "exit-nw"
          ? `M ${cx - 8} ${cy + 4} L ${cx} ${cy - 6} L ${cx + 8} ${cy + 4}`
          : `M ${cx - 4} ${cy - 8} L ${cx + 6} ${cy} L ${cx - 4} ${cy + 8}`;
      routeLayer.appendChild(
        svgEl("path", {
          d: chevronD,
          fill: "none",
          stroke: pal.exitColor2d,
          "stroke-width": 2.8,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      );
    }

    // 2. Shortest / Safest Path Line + Directional Chevrons
    if (state.routeResult && state.routeResult.best.reachable) {
      const pts = state.routeResult.best.path;
      const isHazardous = state.routeResult.best.isDangerous;
      const routeColor = isHazardous ? pal.warnColor2d : pal.exitColor2d;
      const routeGlow = isHazardous ? pal.warnGlow2d : pal.exitGlow2d;
      const dStr = pts
        .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
        .join(" ");

      // Soft outer glow under-stroke
      routeLayer.appendChild(
        svgEl("path", {
          d: dStr,
          fill: "none",
          stroke: routeGlow,
          "stroke-width": 9,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          opacity: 0.34,
          filter: "url(#route-glow)",
        })
      );

      // Solid core route
      routeLayer.appendChild(
        svgEl("path", {
          d: dStr,
          fill: "none",
          stroke: routeColor,
          "stroke-width": 4.2,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      );

      // Animated flowing dashes toward the nearest/safest exit
      routeLayer.appendChild(
        svgEl("path", {
          d: dStr,
          fill: "none",
          stroke: "#ffffff",
          "stroke-width": 2.2,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "stroke-dasharray": "6 12",
          class: "route-flow-line",
          opacity: 0.9,
        })
      );

      // Directional arrow chevrons spaced along path
      let accum = 24;
      for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1];
        const [x2, y2] = pts[i];
        const segLen = Math.hypot(x2 - x1, y2 - y1);
        const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        let distAlong = accum;
        while (distAlong < segLen - 14) {
          const t = distAlong / segLen;
          const ax = x1 + (x2 - x1) * t;
          const ay = y1 + (y2 - y1) * t;
          routeLayer.appendChild(
            svgEl("path", {
              d: "M -5 -4.5 L 4 0 L -5 4.5",
              fill: "none",
              stroke: routeColor,
              "stroke-width": 2.4,
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
              transform: `translate(${ax.toFixed(1)} ${ay.toFixed(1)}) rotate(${angle.toFixed(1)})`,
            })
          );
          distAlong += 56;
        }
        accum = Math.max(18, distAlong - segLen);
      }
    }

    // 3. Current Location Marker (crisp rotated diamond pin — no circle)
    if (state.userLoc) {
      const { x, y } = state.userLoc;
      const diamond = [
        [x, y - 10],
        [x + 10, y],
        [x, y + 10],
        [x - 10, y],
      ];
      routeLayer.appendChild(
        svgEl("polygon", {
          points: ptsToStr(diamond),
          fill: pal.userColor2d,
          stroke: "#ffffff",
          "stroke-width": 2.4,
          "stroke-linejoin": "round",
        })
      );
      const innerDiamond = [
        [x, y - 3.6],
        [x + 3.6, y],
        [x, y + 3.6],
        [x - 3.6, y],
      ];
      routeLayer.appendChild(
        svgEl("polygon", {
          points: ptsToStr(innerDiamond),
          fill: "#ffffff",
        })
      );
    }
  }

  function update2DDoors(openFactor) {
    const angleMag = (Math.PI / 2) * openFactor;
    for (const item of doorSvgNodes) {
      const d = item.door;
      const hx = d.hinge === 0 ? d.x1 : d.x2;
      const hy = d.hinge === 0 ? d.y1 : d.y2;
      const lx = d.hinge === 0 ? d.x2 : d.x1;
      const ly = d.hinge === 0 ? d.y2 : d.y1;
      const dx = lx - hx;
      const dy = ly - hy;
      const len = Math.hypot(dx, dy);
      const baseAngle = Math.atan2(dy, dx);
      const targetAngle = baseAngle + d.swing * angleMag;
      const ex = hx + Math.cos(targetAngle) * len;
      const ey = hy + Math.sin(targetAngle) * len;

      item.leafLine.setAttribute("x1", hx.toFixed(2));
      item.leafLine.setAttribute("y1", hy.toFixed(2));
      item.leafLine.setAttribute("x2", ex.toFixed(2));
      item.leafLine.setAttribute("y2", ey.toFixed(2));

      if (openFactor < 0.03) {
        item.arcPath.setAttribute("d", "");
      } else {
        const sweepFlag = d.swing > 0 ? 1 : 0;
        item.arcPath.setAttribute(
          "d",
          `M ${lx.toFixed(2)} ${ly.toFixed(2)} A ${len.toFixed(2)} ${len.toFixed(2)} 0 0 ${sweepFlag} ${ex.toFixed(2)} ${ey.toFixed(2)}`
        );
      }
    }
  }

  function get2DViewBoxDims() {
    return state.planRotated
      ? { vbW: PLAN_H, vbH: PLAN_W }
      : { vbW: PLAN_W, vbH: PLAN_H };
  }

  function update2DCameraTransform() {
    const { x, y, zoom } = state.cam2d;
    const { vbW, vbH } = get2DViewBoxDims();
    const vbCx = vbW / 2;
    const vbCy = vbH / 2;
    const cx = PLAN_W / 2;
    const cy = PLAN_H / 2;
    const rot = state.planRotated ? " rotate(90)" : "";
    planCamera.setAttribute(
      "transform",
      `translate(${(vbCx + x).toFixed(2)} ${(vbCy + y).toFixed(2)}) scale(${zoom.toFixed(4)})${rot} translate(${(-cx).toFixed(2)} ${(-cy).toFixed(2)})`
    );
  }

  // Convert client pointer coordinates to 2D plan coordinates (accounting for pan, zoom & 90° rotation)
  function clientToPlan2D(clientX, clientY) {
    const rect = planSvg.getBoundingClientRect();
    const { vbW, vbH } = get2DViewBoxDims();
    const scale = Math.min(rect.width / vbW, rect.height / vbH);
    const offsetX = (rect.width - vbW * scale) * 0.5;
    const offsetY = (rect.height - vbH * scale) * 0.5;
    const vbX = (clientX - rect.left - offsetX) / scale;
    const vbY = (clientY - rect.top - offsetY) / scale;

    const vbCx = vbW / 2;
    const vbCy = vbH / 2;
    const cx = PLAN_W / 2;
    const cy = PLAN_H / 2;
    const { x, y, zoom } = state.cam2d;
    const rx = (vbX - (vbCx + x)) / zoom;
    const ry = (vbY - (vbCy + y)) / zoom;

    if (state.planRotated) {
      return { x: ry + cx, y: -rx + cy };
    }
    return { x: rx + cx, y: ry + cy };
  }

  // 2D Pan, Pinch-to-Zoom & Tap-to-Locate Interaction
  (function setup2DControls() {
    const vp = document.getElementById("viewport-2d");
    const pointers = new Map();
    let dragging = false;
    let moved = false;
    let pinchActive = false;
    let lastPinchDist = 0;
    let lastPinchMid = null;
    let downFireId = null;
    let downX = 0, downY = 0;
    let lastX = 0, lastY = 0;

    function clientToSvgDelta(dxPx, dyPx) {
      const rect = planSvg.getBoundingClientRect();
      const { vbW, vbH } = get2DViewBoxDims();
      const scale = Math.min(rect.width / vbW, rect.height / vbH);
      return [dxPx / scale, dyPx / scale];
    }

    function getPinchMetrics() {
      const pts = [...pointers.values()];
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      return {
        dist: Math.hypot(dx, dy) || 1,
        mid: { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 },
      };
    }

    vp.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      vp.setPointerCapture(e.pointerId);

      if (pointers.size === 1) {
        const marker = e.target && e.target.closest ? e.target.closest(".fire-marker") : null;
        downFireId = marker ? Number(marker.dataset.fireId) : null;
        dragging = true;
        moved = false;
        pinchActive = false;
        downX = lastX = e.clientX;
        downY = lastY = e.clientY;
      } else if (pointers.size === 2) {
        pinchActive = true;
        moved = true;
        downFireId = null;
        const m = getPinchMetrics();
        lastPinchDist = m.dist;
        lastPinchMid = m.mid;
      }
    });

    vp.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2 && pinchActive) {
        const m = getPinchMetrics();
        const factor = m.dist / lastPinchDist;
        const nextZoom = Math.min(6, Math.max(0.45, state.cam2d.zoom * factor));
        const ratio = nextZoom / state.cam2d.zoom;
        const rect = planSvg.getBoundingClientRect();
        const [mx, my] = clientToSvgDelta(
          m.mid.x - (rect.left + rect.width / 2),
          m.mid.y - (rect.top + rect.height / 2)
        );
        const [panDx, panDy] = clientToSvgDelta(m.mid.x - lastPinchMid.x, m.mid.y - lastPinchMid.y);
        state.cam2d.x = mx - (mx - state.cam2d.x) * ratio + panDx;
        state.cam2d.y = my - (my - state.cam2d.y) * ratio + panDy;
        state.cam2d.zoom = nextZoom;
        lastPinchDist = m.dist;
        lastPinchMid = m.mid;
        update2DCameraTransform();
        return;
      }

      if (!dragging || pinchActive) return;
      if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
        moved = true;
        vp.classList.add("is-dragging");
      }
      if (!moved) return;
      const [dx, dy] = clientToSvgDelta(e.clientX - lastX, e.clientY - lastY);
      state.cam2d.x += dx;
      state.cam2d.y += dy;
      lastX = e.clientX;
      lastY = e.clientY;
      update2DCameraTransform();
    });

    function releasePointer(e, isCancel) {
      const wasSingle = pointers.size === 1 && dragging && !pinchActive;
      pointers.delete(e.pointerId);

      if (!isCancel && wasSingle && !moved) {
        if (downFireId !== null) {
          removeFireById(downFireId);
        } else {
          const pt = clientToPlan2D(e.clientX, e.clientY);
          const hitFire = findFireAtPoint(pt.x, pt.y);
          if (hitFire) {
            removeFireById(hitFire.id);
          } else if (pointInPolygon(pt.x, pt.y, OUTER_FOOTPRINT)) {
            handleMapPick(pt.x, pt.y);
          }
        }
      }

      if (pointers.size === 1) {
        const remaining = [...pointers.values()][0];
        lastX = remaining.x;
        lastY = remaining.y;
        pinchActive = false;
        dragging = true;
      } else if (pointers.size === 0) {
        downFireId = null;
        dragging = false;
        pinchActive = false;
        vp.classList.remove("is-dragging");
      }
    }

    vp.addEventListener("pointerup", (e) => releasePointer(e, false));
    vp.addEventListener("pointercancel", (e) => releasePointer(e, true));

    vp.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = Math.exp(-e.deltaY * 0.0014);
        const nextZoom = Math.min(6, Math.max(0.45, state.cam2d.zoom * factor));
        const ratio = nextZoom / state.cam2d.zoom;
        const rect = planSvg.getBoundingClientRect();
        const [mx, my] = clientToSvgDelta(
          e.clientX - (rect.left + rect.width / 2),
          e.clientY - (rect.top + rect.height / 2)
        );
        state.cam2d.x = mx - (mx - state.cam2d.x) * ratio;
        state.cam2d.y = my - (my - state.cam2d.y) * ratio;
        state.cam2d.zoom = nextZoom;
        update2DCameraTransform();
      },
      { passive: false }
    );
  })();

  // --------------------------------------------------------------------------
  // 5. 3D ARCHITECTURAL WEBGL2 ENGINE + 3D ROUTE & RAY PICKING
  // --------------------------------------------------------------------------
  const canvas = document.getElementById("plan-canvas");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });

  const WORLD_SCALE = 1 / 1000;
  function toWorldX(px) {
    return (px - CENTER_X) * WORLD_SCALE;
  }
  function toWorldZ(py) {
    return (py - CENTER_Y) * WORLD_SCALE;
  }
  function fromWorldX(wx) {
    return wx / WORLD_SCALE + CENTER_X;
  }
  function fromWorldZ(wz) {
    return wz / WORLD_SCALE + CENTER_Y;
  }

  function triangulatePolygon(pts) {
    const n = pts.length;
    if (n < 3) return [];
    let area = 0;
    for (let i = 0; i < n; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % n];
      area += x1 * y2 - x2 * y1;
    }
    const idx = [];
    for (let i = 0; i < n; i++) idx.push(area >= 0 ? i : n - 1 - i);

    function cross(a, b, c) {
      return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    }
    function inTri(p, a, b, c) {
      const c1 = cross(a, b, p);
      const c2 = cross(b, c, p);
      const c3 = cross(c, a, p);
      return c1 >= -1e-7 && c2 >= -1e-7 && c3 >= -1e-7;
    }

    const tris = [];
    let guard = 0;
    while (idx.length > 3 && guard++ < n * n) {
      let clipped = false;
      for (let i = 0; i < idx.length; i++) {
        const i0 = idx[(i - 1 + idx.length) % idx.length];
        const i1 = idx[i];
        const i2 = idx[(i + 1) % idx.length];
        const a = pts[i0], b = pts[i1], c = pts[i2];
        if (cross(a, b, c) <= 1e-7) continue;
        let contains = false;
        for (let j = 0; j < idx.length; j++) {
          const ij = idx[j];
          if (ij === i0 || ij === i1 || ij === i2) continue;
          if (inTri(pts[ij], a, b, c)) {
            contains = true;
            break;
          }
        }
        if (!contains) {
          tris.push([a, b, c]);
          idx.splice(i, 1);
          clipped = true;
          break;
        }
      }
      if (!clipped) break;
    }
    if (idx.length === 3) {
      tris.push([pts[idx[0]], pts[idx[1]], pts[idx[2]]]);
    }
    return tris;
  }

  const Mat4 = {
    multiply(a, b) {
      const out = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          out[c * 4 + r] =
            a[0 * 4 + r] * b[c * 4 + 0] +
            a[1 * 4 + r] * b[c * 4 + 1] +
            a[2 * 4 + r] * b[c * 4 + 2] +
            a[3 * 4 + r] * b[c * 4 + 3];
        }
      }
      return out;
    },
    perspective(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2);
      const nf = 1 / (near - far);
      const m = new Float32Array(16);
      m[0] = f / aspect;
      m[5] = f;
      m[10] = (far + near) * nf;
      m[11] = -1;
      m[14] = 2 * far * near * nf;
      return m;
    },
    ortho(l, r, b, t, n, f) {
      const m = new Float32Array(16);
      m[0] = 2 / (r - l);
      m[5] = 2 / (t - b);
      m[10] = -2 / (f - n);
      m[12] = -(r + l) / (r - l);
      m[13] = -(t + b) / (t - b);
      m[14] = -(f + n) / (f - n);
      m[15] = 1;
      return m;
    },
    lookAt(eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;
      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;
      const m = new Float32Array(16);
      m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
      m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
      m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
      m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      m[15] = 1;
      return m;
    },
    invert(m) {
      const out = new Float32Array(16);
      const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
      const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
      const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
      const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
      const b00 = a00 * a11 - a01 * a10;
      const b01 = a00 * a12 - a02 * a10;
      const b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11;
      const b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30;
      const b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31;
      const b10 = a21 * a33 - a23 * a31;
      const b11 = a22 * a33 - a23 * a32;
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (Math.abs(det) < 1e-12) return null;
      det = 1 / det;
      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },
    unproject(ndcX, ndcY, ndcZ, invVP) {
      const x = invVP[0] * ndcX + invVP[4] * ndcY + invVP[8] * ndcZ + invVP[12];
      const y = invVP[1] * ndcX + invVP[5] * ndcY + invVP[9] * ndcZ + invVP[13];
      const z = invVP[2] * ndcX + invVP[6] * ndcY + invVP[10] * ndcZ + invVP[14];
      const w = invVP[3] * ndcX + invVP[7] * ndcY + invVP[11] * ndcZ + invVP[15];
      return [x / w, y / w, z / w];
    },
  };

  class MeshBuilder {
    constructor() {
      this.data = [];
    }
    pushVertex(px, py, pz, nx, ny, nz, col, ao = 1.0) {
      this.data.push(px, py, pz, nx, ny, nz, col[0], col[1], col[2], ao);
    }
    addTri(a, b, c, n, col, aoA = 1, aoB = 1, aoC = 1) {
      this.pushVertex(a[0], a[1], a[2], n[0], n[1], n[2], col, aoA);
      this.pushVertex(b[0], b[1], b[2], n[0], n[1], n[2], col, aoB);
      this.pushVertex(c[0], c[1], c[2], n[0], n[1], n[2], col, aoC);
    }
    addQuad(a, b, c, d, n, col, aoA = 1, aoB = 1, aoC = 1, aoD = 1) {
      this.addTri(a, b, c, n, col, aoA, aoB, aoC);
      this.addTri(a, c, d, n, col, aoA, aoC, aoD);
    }
    addWallBox(x1, z1, x2, z2, thick, y0, y1, sideCol, topCol, extendCap = true) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1e-6) return;
      const ux = dx / len, uz = dz / len;
      const nx = -uz, nz = ux;
      const ht = thick * 0.5;
      const cap = extendCap ? ht : 0;

      const ax = x1 - ux * cap, az = z1 - uz * cap;
      const bx = x2 + ux * cap, bz = z2 + uz * cap;

      const p0 = [ax + nx * ht, az + nz * ht];
      const p1 = [bx + nx * ht, bz + nz * ht];
      const p2 = [bx - nx * ht, bz - nz * ht];
      const p3 = [ax - nx * ht, az - nz * ht];

      const aoBase = y0 <= 0.002 ? 0.74 : 0.92;

      this.addQuad([p0[0], y1, p0[1]], [p1[0], y1, p1[1]], [p2[0], y1, p2[1]], [p3[0], y1, p3[1]], [0, 1, 0], topCol);
      if (y0 > 0.001) {
        this.addQuad([p3[0], y0, p3[1]], [p2[0], y0, p2[1]], [p1[0], y0, p1[1]], [p0[0], y0, p0[1]], [0, -1, 0], sideCol, 0.78, 0.78, 0.78, 0.78);
      }
      this.addQuad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [nx, 0, nz], sideCol, aoBase, aoBase, 1, 1);
      this.addQuad([p2[0], y0, p2[1]], [p3[0], y0, p3[1]], [p3[0], y1, p3[1]], [p2[0], y1, p2[1]], [-nx, 0, -nz], sideCol, aoBase, aoBase, 1, 1);
      this.addQuad([p1[0], y0, p1[1]], [p2[0], y0, p2[1]], [p2[0], y1, p2[1]], [p1[0], y1, p1[1]], [ux, 0, uz], sideCol, aoBase, aoBase, 1, 1);
      this.addQuad([p3[0], y0, p3[1]], [p0[0], y0, p0[1]], [p0[0], y1, p0[1]], [p3[0], y1, p3[1]], [-ux, 0, -uz], sideCol, aoBase, aoBase, 1, 1);
    }
    addPolygonSlab(pts2d, y0, y1, topCol, sideCol = null) {
      const tris = triangulatePolygon(pts2d);
      for (const [a, b, c] of tris) {
        this.addTri(
          [toWorldX(a[0]), y1, toWorldZ(a[1])],
          [toWorldX(c[0]), y1, toWorldZ(c[1])],
          [toWorldX(b[0]), y1, toWorldZ(b[1])],
          [0, 1, 0],
          topCol
        );
      }
      if (sideCol && y1 > y0) {
        for (let i = 0; i < pts2d.length; i++) {
          const a = pts2d[i];
          const b = pts2d[(i + 1) % pts2d.length];
          const x1 = toWorldX(a[0]), z1 = toWorldZ(a[1]);
          const x2 = toWorldX(b[0]), z2 = toWorldZ(b[1]);
          const dx = x2 - x1, dz = z2 - z1;
          const len = Math.hypot(dx, dz) || 1;
          const nx = dz / len, nz = -dx / len;
          this.addQuad([x1, y0, z1], [x2, y0, z2], [x2, y1, z2], [x1, y1, z1], [nx, 0, nz], sideCol, 0.84, 0.84, 1, 1);
        }
      }
    }
    addCurvedWall(cx, cy, r, a0, a1, thick, y0, y1, sideCol, topCol, segs = 18) {
      const ht = thick * 0.5;
      const rOut = r * WORLD_SCALE + ht;
      const rIn = r * WORLD_SCALE - ht;
      const wx = toWorldX(cx);
      const wz = toWorldZ(cy);

      for (let i = 0; i < segs; i++) {
        const t0 = a0 + ((a1 - a0) * i) / segs;
        const t1 = a0 + ((a1 - a0) * (i + 1)) / segs;
        const c0 = Math.cos(t0), s0 = Math.sin(t0);
        const c1 = Math.cos(t1), s1 = Math.sin(t1);

        const o0 = [wx + c0 * rOut, wz + s0 * rOut];
        const o1 = [wx + c1 * rOut, wz + s1 * rOut];
        const i0 = [wx + c0 * rIn, wz + s0 * rIn];
        const i1 = [wx + c1 * rIn, wz + s1 * rIn];

        this.addQuad([o0[0], y1, o0[1]], [o1[0], y1, o1[1]], [i1[0], y1, i1[1]], [i0[0], y1, i0[1]], [0, 1, 0], topCol);
        const nOut = [Math.cos((t0 + t1) * 0.5), 0, Math.sin((t0 + t1) * 0.5)];
        this.addQuad([o0[0], y0, o0[1]], [o1[0], y0, o1[1]], [o1[0], y1, o1[1]], [o0[0], y1, o0[1]], nOut, sideCol, 0.74, 0.74, 1, 1);
        this.addQuad([i1[0], y0, i1[1]], [i0[0], y0, i0[1]], [i0[0], y1, i0[1]], [i1[0], y1, i1[1]], [-nOut[0], 0, -nOut[2]], sideCol, 0.74, 0.74, 1, 1);
      }
    }
    addBox(x0, y0, z0, x1, y1, z1, topCol, sideCol) {
      this.addQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], topCol);
      this.addQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], sideCol, 0.82, 0.82, 1, 1);
      this.addQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], sideCol, 0.82, 0.82, 1, 1);
      this.addQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], sideCol, 0.82, 0.82, 1, 1);
      this.addQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], sideCol, 0.82, 0.82, 1, 1);
    }
    // 3D Octahedron diamond pin (zero circles/spheres, crisp geometric marker)
    addOctahedron(cx, cy, cz, r, h, col) {
      const top = [cx, cy + h, cz];
      const bot = [cx, cy - h, cz];
      const p0 = [cx + r, cy, cz];
      const p1 = [cx, cy, cz + r];
      const p2 = [cx - r, cy, cz];
      const p3 = [cx, cy, cz - r];
      const ring = [p0, p1, p2, p3];
      for (let i = 0; i < 4; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % 4];
        const nx = (a[0] + b[0]) * 0.5 - cx;
        const nz = (a[2] + b[2]) * 0.5 - cz;
        const nLen = Math.hypot(nx, 0.6 * r, nz) || 1;
        this.addTri(a, b, top, [nx / nLen, (0.6 * r) / nLen, nz / nLen], col, 0.92, 0.92, 1.0);
        this.addTri(b, a, bot, [nx / nLen, (-0.6 * r) / nLen, nz / nLen], col, 0.85, 0.85, 0.72);
      }
    }
    toFloat32Array() {
      return new Float32Array(this.data);
    }
  }

  let progMain = null, progShadow = null, progGround = null, progRoute = null;
  let shadowFbo = null, shadowTex = null;
  const SHADOW_SIZE = 2048;

  let opaqueVao = null, opaqueVbo = null, opaqueCount = 0;
  let glassVao = null, glassVbo = null, glassCount = 0;
  let routeVao = null, routeVbo = null, routeCount = 0;
  let groundVao = null;

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  function createProgram(vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(p));
    }
    return p;
  }

  function initWebGL() {
    if (!gl) return;

    progShadow = createProgram(
      `#version 300 es
      layout(location = 0) in vec3 aPos;
      uniform mat4 uLightVP;
      void main() { gl_Position = uLightVP * vec4(aPos, 1.0); }`,
      `#version 300 es
      precision highp float;
      void main() {}`
    );

    progMain = createProgram(
      `#version 300 es
      layout(location = 0) in vec3 aPos;
      layout(location = 1) in vec3 aNorm;
      layout(location = 2) in vec3 aColor;
      layout(location = 3) in float aAo;
      uniform mat4 uVP;
      uniform mat4 uLightVP;
      out vec3 vNorm;
      out vec3 vColor;
      out float vAo;
      out vec4 vLightPos;
      out vec3 vWorldPos;
      void main() {
        vNorm = aNorm;
        vColor = aColor;
        vAo = aAo;
        vWorldPos = aPos;
        vLightPos = uLightVP * vec4(aPos, 1.0);
        gl_Position = uVP * vec4(aPos, 1.0);
      }`,
      `#version 300 es
      precision highp float;
      in vec3 vNorm;
      in vec3 vColor;
      in float vAo;
      in vec4 vLightPos;
      in vec3 vWorldPos;
      uniform sampler2D uShadowMap;
      uniform vec3 uLightDir;
      uniform vec3 uSkyColor;
      uniform vec3 uGroundColor;
      uniform vec3 uCamPos;
      uniform float uAlpha;
      out vec4 fragColor;

      float calcShadow(vec4 lightPos, vec3 n) {
        vec3 proj = lightPos.xyz / lightPos.w;
        proj = proj * 0.5 + 0.5;
        if (proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) return 1.0;
        float bias = max(0.0022 * (1.0 - dot(n, uLightDir)), 0.0007);
        float texel = 1.0 / ${SHADOW_SIZE.toFixed(1)};
        float lit = 0.0;
        for (int x = -1; x <= 1; x++) {
          for (int y = -1; y <= 1; y++) {
            float d = texture(uShadowMap, proj.xy + vec2(x, y) * texel).r;
            lit += (proj.z - bias <= d) ? 1.0 : 0.0;
          }
        }
        return lit / 9.0;
      }

      void main() {
        vec3 n = normalize(vNorm);
        vec3 l = normalize(uLightDir);
        float ndl = max(dot(n, l), 0.0);
        float shadow = calcShadow(vLightPos, n);
        vec3 fillDir = normalize(vec3(-0.55, 0.55, -0.62));
        float fill = max(dot(n, fillDir), 0.0) * 0.22;
        float hemi = n.y * 0.5 + 0.5;
        vec3 amb = mix(uGroundColor, uSkyColor, hemi) * 0.56;
        vec3 sun = vec3(1.0, 0.97, 0.92) * (ndl * (0.34 + 0.48 * shadow));
        vec3 litColor = vColor * (amb + sun + fill) * vAo;
        if (uAlpha < 0.99) {
          vec3 v = normalize(uCamPos - vWorldPos);
          vec3 h = normalize(l + v);
          float spec = pow(max(dot(n, h), 0.0), 48.0) * 0.45;
          litColor += vec3(spec);
        }
        fragColor = vec4(litColor, uAlpha);
      }`
    );

    // Emissive animated shader for 3D route ribbon, beacons & flickering 3D fire flames
    progRoute = createProgram(
      `#version 300 es
      layout(location = 0) in vec3 aPos;
      layout(location = 1) in vec3 aNorm;
      layout(location = 2) in vec3 aColor;
      layout(location = 3) in float aDist;
      uniform mat4 uVP;
      uniform float uTime;
      out vec3 vNorm;
      out vec3 vColor;
      out float vDist;
      void main() {
        vec3 pos = aPos;
        // Negative codes < -1.5 mark animated 3D flame vertices (sway & vertical flicker)
        if (aDist < -1.5) {
          float hFactor = clamp((pos.y - 0.005) / 0.06, 0.0, 1.0);
          float phase = uTime * 9.5 + pos.x * 55.0 + pos.z * 48.0;
          pos.x += sin(phase) * 0.004 * hFactor;
          pos.z += cos(phase * 1.13) * 0.004 * hFactor;
          pos.y += sin(phase * 1.45) * 0.005 * hFactor;
        }
        vNorm = aNorm;
        vColor = aColor;
        vDist = aDist;
        gl_Position = uVP * vec4(pos, 1.0);
      }`,
      `#version 300 es
      precision highp float;
      in vec3 vNorm;
      in vec3 vColor;
      in float vDist;
      uniform float uTime;
      uniform vec3 uPulseColor;
      out vec4 fragColor;
      void main() {
        vec3 n = normalize(vNorm);
        float shade = 0.78 + 0.22 * max(dot(n, normalize(vec3(0.4, 0.9, 0.3))), 0.0);
        vec3 col = vColor * shade;
        float alpha = 0.96;
        if (vDist >= 0.0) {
          // Animated directional light pulses traveling from start toward exit
          float wave = sin(vDist * 46.0 - uTime * 7.5);
          float pulse = smoothstep(0.55, 0.98, wave);
          col = mix(col, uPulseColor, pulse * 0.75);
        } else if (vDist < -1.5) {
          // Glowing fire flames
          float glow = 0.90 + 0.14 * sin(uTime * 12.0);
          col = vColor * glow;
          alpha = 0.92;
        } else if (vDist < -1.15) {
          // Translucent fire hazard floor zone
          alpha = 0.32;
        }
        fragColor = vec4(col, alpha);
      }`
    );

    progGround = createProgram(
      `#version 300 es
      layout(location = 0) in vec2 aQuad;
      uniform mat4 uVP;
      out vec2 vWorldXZ;
      void main() {
        vec2 xz = aQuad * 3.8;
        vWorldXZ = xz;
        gl_Position = uVP * vec4(xz.x, -0.017, xz.y, 1.0);
      }`,
      `#version 300 es
      precision highp float;
      in vec2 vWorldXZ;
      uniform vec3 uBgColor;
      uniform vec3 uGridColor;
      out vec4 fragColor;
      void main() {
        float dist = length(vWorldXZ);
        float fade = smoothstep(2.6, 0.55, dist);
        vec2 coord = vWorldXZ / 0.048;
        vec2 g = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        vec3 col = mix(uBgColor, uGridColor, line * fade * 0.72);
        fragColor = vec4(col, 1.0);
      }`
    );

    groundVao = gl.createVertexArray();
    gl.bindVertexArray(groundVao);
    const gvbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gvbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    opaqueVao = gl.createVertexArray();
    opaqueVbo = gl.createBuffer();
    setupMeshVao(opaqueVao, opaqueVbo);

    glassVao = gl.createVertexArray();
    glassVbo = gl.createBuffer();
    setupMeshVao(glassVao, glassVbo);

    routeVao = gl.createVertexArray();
    routeVbo = gl.createBuffer();
    setupMeshVao(routeVao, routeVbo);

    rebuild3DGeometry();
    rebuild3DRouteGeometry();
  }

  function setupMeshVao(vao, vbo) {
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const stride = 10 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 6 * 4);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 9 * 4);
    gl.bindVertexArray(null);
  }

  function rebuild3DGeometry() {
    if (!gl) return;
    const pal = currentPalette();
    const opaque = new MeshBuilder();
    const glass = new MeshBuilder();

    const baseWallH = 0.068 * state.wallHeightScale;
    const doorH = baseWallH * 0.78;
    const winSillH = baseWallH * 0.28;
    const winTopH = baseWallH * 0.80;

    opaque.addPolygonSlab(OUTER_FOOTPRINT, -0.016, 0.0, hexToRgb01(pal.corridor), pal.plinth);
    const dark = isDarkScheme();
    for (const z of ZONES) {
      opaque.addPolygonSlab(z.pts, 0.0, 0.0007, hexToRgb01(dark ? z.dark : z.light));
    }
    for (const room of ROOMS) {
      opaque.addPolygonSlab(room.pts, 0.0, 0.0014, hexToRgb01(pal[room.kind]));
    }

    for (const [x1, y1, x2, y2, w] of WALLS) {
      const isExt = w > 5.5;
      opaque.addWallBox(
        toWorldX(x1), toWorldZ(y1), toWorldX(x2), toWorldZ(y2),
        w * WORLD_SCALE * 1.15, 0.0, baseWallH,
        isExt ? pal.wallSideExt : pal.wallSide, pal.wallTop, true
      );
    }

    for (const cw of CURVED_WALLS) {
      opaque.addCurvedWall(
        cw.cx, cw.cy, cw.r, cw.a0, cw.a1,
        cw.thickness * WORLD_SCALE * 1.15, 0.0, baseWallH,
        pal.wallSide, pal.wallTop, 20
      );
    }

    const openAngle = (Math.PI / 2) * state.doorAnim;
    for (const d of DOORS) {
      const wx1 = toWorldX(d.x1), wz1 = toWorldZ(d.y1);
      const wx2 = toWorldX(d.x2), wz2 = toWorldZ(d.y2);

      opaque.addWallBox(wx1, wz1, wx2, wz2, INT * WORLD_SCALE * 1.15, doorH, baseWallH, pal.wallSide, pal.wallTop, false);
      opaque.addWallBox(wx1, wz1, wx2, wz2, INT * WORLD_SCALE * 1.25, 0.0, 0.0022, pal.doorFrame3d, pal.doorFrame3d, false);

      if (d.type === "threshold") continue;

      const hx = d.hinge === 0 ? wx1 : wx2;
      const hz = d.hinge === 0 ? wz1 : wz2;
      const lx = d.hinge === 0 ? wx2 : wx1;
      const lz = d.hinge === 0 ? wz2 : wz1;
      const dx = lx - hx, dz = lz - hz;
      const len = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx) + d.swing * openAngle;
      opaque.addWallBox(hx, hz, hx + Math.cos(a) * len, hz + Math.sin(a) * len, 0.0036, 0.002, doorH - 0.001, pal.doorWood, pal.doorWood, false);
    }

    for (const [x1, y1, x2, y2, w] of WINDOWS) {
      const isExt = w > 5.5;
      const wx1 = toWorldX(x1), wz1 = toWorldZ(y1);
      const wx2 = toWorldX(x2), wz2 = toWorldZ(y2);
      const wt = w * WORLD_SCALE * 1.15;
      const sideC = isExt ? pal.wallSideExt : pal.wallSide;

      opaque.addWallBox(wx1, wz1, wx2, wz2, wt, 0.0, winSillH, sideC, pal.doorFrame3d, false);
      opaque.addWallBox(wx1, wz1, wx2, wz2, wt, winTopH, baseWallH, sideC, pal.wallTop, false);

      const mx = (wx1 + wx2) * 0.5, mz = (wz1 + wz2) * 0.5;
      const ux = (wx2 - wx1) / (Math.hypot(wx2 - wx1, wz2 - wz1) || 1);
      const uz = (wz2 - wz1) / (Math.hypot(wx2 - wx1, wz2 - wz1) || 1);
      opaque.addWallBox(mx - ux * 0.0015, mz - uz * 0.0015, mx + ux * 0.0015, mz + uz * 0.0015, wt * 0.65, winSillH, winTopH, pal.doorFrame3d, pal.doorFrame3d, false);
      glass.addWallBox(wx1, wz1, wx2, wz2, wt * 0.28, winSillH, winTopH, pal.glass, pal.glass, false);
    }

    const stairMaxH = Math.min(baseWallH * 0.72, 0.052);
    for (const st of STAIRS) {
      if (st.dir === "up") {
        const landingH = st.h * st.landingRatio;
        const flightH = st.h - landingH;
        const stepDepth = flightH / st.steps;
        opaque.addBox(toWorldX(st.x), 0.0, toWorldZ(st.y + flightH), toWorldX(st.x + st.w), 0.004, toWorldZ(st.y + st.h), pal.stair3d, pal.stairRiser);
        for (let i = 0; i < st.steps; i++) {
          const h = 0.004 + ((i + 1) / st.steps) * (stairMaxH - 0.004);
          const py1 = st.y + flightH - i * stepDepth;
          opaque.addBox(toWorldX(st.x), 0.0, toWorldZ(py1 - stepDepth), toWorldX(st.x + st.w), h, toWorldZ(py1), pal.stair3d, pal.stairRiser);
        }
      } else {
        const landingW = st.w * st.landingRatio;
        const flightW = st.w - landingW;
        const stepDepth = flightW / st.steps;
        for (let i = 0; i < st.steps; i++) {
          const h = 0.004 + ((i + 1) / st.steps) * (stairMaxH - 0.004);
          const px0 = st.x + i * stepDepth;
          opaque.addBox(toWorldX(px0), 0.0, toWorldZ(st.y), toWorldX(px0 + stepDepth), h, toWorldZ(st.y + st.h), pal.stair3d, pal.stairRiser);
        }
        opaque.addBox(toWorldX(st.x + flightW), 0.0, toWorldZ(st.y), toWorldX(st.x + st.w), stairMaxH, toWorldZ(st.y + st.h), pal.stair3d, pal.stairRiser);
      }
    }

    const opArr = opaque.toFloat32Array();
    opaqueCount = opArr.length / 10;
    gl.bindBuffer(gl.ARRAY_BUFFER, opaqueVbo);
    gl.bufferData(gl.ARRAY_BUFFER, opArr, gl.DYNAMIC_DRAW);

    const glArr = glass.toFloat32Array();
    glassCount = glArr.length / 10;
    gl.bindBuffer(gl.ARRAY_BUFFER, glassVbo);
    gl.bufferData(gl.ARRAY_BUFFER, glArr, gl.DYNAMIC_DRAW);
  }

  // Build 3D Exit Beacons, 3D User Pin, and 3D Animated Route Ribbon
  function rebuild3DRouteGeometry() {
    if (!gl) return;
    const pal = currentPalette();
    const mb = new MeshBuilder();
    const baseWallH = 0.068 * state.wallHeightScale;
    const activeExitId = state.routeResult && state.routeResult.best.reachable
      ? state.routeResult.best.exit.id
      : null;

    // 1. Two 3D Exit Beacons (glowing green floor pad + vertical exit sign beacon)
    for (const ex of EXITS) {
      const isActive = ex.id === activeExitId;
      const col = isActive ? pal.exitActive3d : pal.exitPad3d;
      const p = ex.pad;
      // Floor exit pad (ao = -1 marks non-pulsing solid beacon in progRoute)
      const x0 = toWorldX(p.x), x1 = toWorldX(p.x + p.w);
      const z0 = toWorldZ(p.y), z1 = toWorldZ(p.y + p.h);
      mb.addQuad([x0, 0.006, z1], [x1, 0.006, z1], [x1, 0.006, z0], [x0, 0.006, z0], [0, 1, 0], col, -1, -1, -1, -1);

      // Floating geometric exit beacon diamond above the exit
      const exX = toWorldX(ex.x);
      const exZ = toWorldZ(ex.y);
      const pillarH = Math.max(0.045, baseWallH * 1.05);
      // Slim vertical beacon stem
      mb.addWallBox(exX - 0.002, exZ, exX + 0.002, exZ, 0.004, 0.006, pillarH, col, col, false);
      // Mark stem as non-pulsing by setting its ao slot (-1)
      for (let i = mb.data.length - 1; i >= 9; i -= 10) {
        if (mb.data[i] >= 0) mb.data[i] = -1;
        else break;
      }
      const markStart = mb.data.length;
      mb.addOctahedron(exX, pillarH + 0.015, exZ, isActive ? 0.016 : 0.012, isActive ? 0.022 : 0.016, col);
      for (let i = markStart + 9; i < mb.data.length; i += 10) mb.data[i] = -1;
    }

    // 2. 3D Shortest / Safest Path Ribbon (green when safe, amber when both exits hazardous)
    if (state.routeResult && state.routeResult.best.reachable) {
      const pts = state.routeResult.best.path;
      const isHazardous = state.routeResult.best.isDangerous;
      const ribbonCol = isHazardous ? pal.routeWarn3d : pal.route3d;
      const ribbonW = 0.0095;
      const yBase = 0.0065;
      const yTop = 0.0115;
      let distSoFar = 0;

      for (let i = 0; i < pts.length - 1; i++) {
        const x1 = toWorldX(pts[i][0]), z1 = toWorldZ(pts[i][1]);
        const x2 = toWorldX(pts[i + 1][0]), z2 = toWorldZ(pts[i + 1][1]);
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 1e-5) continue;
        const ux = dx / len, uz = dz / len;
        const nx = -uz * (ribbonW * 0.5), nz = ux * (ribbonW * 0.5);
        const cap = ribbonW * 0.5;

        const ax = x1 - ux * cap, az = z1 - uz * cap;
        const bx = x2 + ux * cap, bz = z2 + uz * cap;

        const d0 = distSoFar;
        const d1 = distSoFar + len;
        distSoFar = d1;

        const p0 = [ax + nx, az + nz];
        const p1 = [bx + nx, bz + nz];
        const p2 = [bx - nx, bz - nz];
        const p3 = [ax - nx, az - nz];

        mb.addQuad([p0[0], yTop, p0[1]], [p1[0], yTop, p1[1]], [p2[0], yTop, p2[1]], [p3[0], yTop, p3[1]], [0, 1, 0], ribbonCol, d0, d1, d1, d0);
        mb.addQuad([p0[0], yBase, p0[1]], [p1[0], yBase, p1[1]], [p1[0], yTop, p1[1]], [p0[0], yTop, p0[1]], [-uz, 0, ux], ribbonCol, d0, d1, d1, d0);
        mb.addQuad([p2[0], yBase, p2[1]], [p3[0], yBase, p3[1]], [p3[0], yTop, p3[1]], [p2[0], yTop, p2[1]], [uz, 0, -ux], ribbonCol, d1, d0, d0, d1);
      }
    }

    // 3. 3D Current Location Marker (blue hovering diamond beacon)
    if (state.userLoc) {
      const ux = toWorldX(state.userLoc.x);
      const uz = toWorldZ(state.userLoc.y);
      const pinStart = mb.data.length;
      const pinY = Math.max(0.036, baseWallH * 0.72);
      mb.addWallBox(ux - 0.0018, uz, ux + 0.0018, uz, 0.0036, 0.004, pinY, pal.userPin3d, pal.userPin3d, false);
      mb.addOctahedron(ux, pinY + 0.016, uz, 0.015, 0.022, pal.userPin3d);
      for (let i = pinStart + 9; i < mb.data.length; i += 10) mb.data[i] = -1;
    }

    // 4. 3D Flickering Fire Sources & Hazard Pads
    for (const f of state.fires) {
      const d = f.density / 100;
      const fx = toWorldX(f.x);
      const fz = toWorldZ(f.y);
      const { coreR } = fireRadii(f.density);

      // Translucent octagonal hazard pad on floor (code -1.3)
      const zoneStart = mb.data.length;
      const oct = octagonPoints(f.x, f.y, coreR * 1.15);
      for (let i = 0; i < oct.length; i++) {
        const a = oct[i];
        const b = oct[(i + 1) % oct.length];
        mb.addTri(
          [fx, 0.0045, fz],
          [toWorldX(b[0]), 0.0045, toWorldZ(b[1])],
          [toWorldX(a[0]), 0.0045, toWorldZ(a[1])],
          [0, 1, 0],
          pal.fireZone3d,
          -1.3, -1.3, -1.3
        );
      }
      for (let i = zoneStart + 9; i < mb.data.length; i += 10) mb.data[i] = -1.3;

      // Multi-layered flickering 3D flame pyramids (code -2.0)
      const flameStart = mb.data.length;
      const flameH = (0.028 + 0.044 * d) * Math.max(0.65, state.wallHeightScale);
      const flameR = 0.010 + 0.014 * d;
      // Outer crimson-orange flames (main + 2 offset tongues)
      mb.addOctahedron(fx, flameH * 0.48 + 0.004, fz, flameR, flameH * 0.52, pal.fireOuter3d);
      mb.addOctahedron(fx + flameR * 0.45, flameH * 0.34 + 0.004, fz - flameR * 0.3, flameR * 0.65, flameH * 0.36, pal.fireOuter3d);
      mb.addOctahedron(fx - flameR * 0.4, flameH * 0.32 + 0.004, fz + flameR * 0.35, flameR * 0.62, flameH * 0.34, pal.fireOuter3d);
      // Bright yellow inner core flame
      mb.addOctahedron(fx, flameH * 0.36 + 0.005, fz, flameR * 0.55, flameH * 0.38, pal.fireInner3d);
      for (let i = flameStart + 9; i < mb.data.length; i += 10) mb.data[i] = -2.0;
    }

    const arr = mb.toFloat32Array();
    routeCount = arr.length / 10;
    gl.bindBuffer(gl.ARRAY_BUFFER, routeVbo);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
  }

  function resizeCanvas() {
    if (!gl) return;
    const vp = document.getElementById("viewport-3d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(vp.clientWidth * dpr));
    const h = Math.max(1, Math.floor(vp.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function render3D() {
    if (!gl || state.mode === "2d") return;
    resizeCanvas();
    const w = canvas.width;
    const h = canvas.height;
    if (w <= 1 || h <= 1) return;

    const pal = currentPalette();
    const c = state.cam3d;
    const aspect = w / h;
    // Automatically pull back camera slightly on narrow portrait screens so the building fits cleanly
    const portraitBoost = aspect < 1 ? 1 / Math.max(0.54, aspect) : 1;
    const effDist = c.dist * portraitBoost;
    const cp = Math.cos(c.pitch);
    const eye = [
      c.targetX + Math.sin(c.yaw) * cp * effDist,
      Math.sin(c.pitch) * effDist,
      c.targetZ + Math.cos(c.yaw) * cp * effDist,
    ];

    const proj = Mat4.perspective((38 * Math.PI) / 180, aspect, 0.05, 20.0);
    const view = Mat4.lookAt(eye, [c.targetX, 0.015, c.targetZ], [0, 1, 0]);
    const vp = Mat4.multiply(proj, view);
    state.lastVP = vp;
    state.lastInvVP = Mat4.invert(vp);

    const lightDir = [0.46, 0.80, 0.38];
    const lightEye = [lightDir[0] * 1.6, lightDir[1] * 1.6, lightDir[2] * 1.6];
    const lightProj = Mat4.ortho(-0.78, 0.78, -0.78, 0.78, 0.2, 4.0);
    const lightView = Mat4.lookAt(lightEye, [0, 0, 0], [0, 1, 0]);
    const lightVP = Mat4.multiply(lightProj, lightView);

    // Pass 1: Shadow Map
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.useProgram(progShadow);
    gl.uniformMatrix4fv(gl.getUniformLocation(progShadow, "uLightVP"), false, lightVP);
    gl.bindVertexArray(opaqueVao);
    gl.drawArrays(gl.TRIANGLES, 0, opaqueCount);

    // Pass 2: Main Scene
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(pal.bg[0], pal.bg[1], pal.bg[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(progGround);
    gl.uniformMatrix4fv(gl.getUniformLocation(progGround, "uVP"), false, vp);
    gl.uniform3fv(gl.getUniformLocation(progGround, "uBgColor"), pal.bg);
    gl.uniform3fv(gl.getUniformLocation(progGround, "uGridColor"), pal.gridMinor);
    gl.bindVertexArray(groundVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.useProgram(progMain);
    gl.uniformMatrix4fv(gl.getUniformLocation(progMain, "uVP"), false, vp);
    gl.uniformMatrix4fv(gl.getUniformLocation(progMain, "uLightVP"), false, lightVP);
    gl.uniform3fv(gl.getUniformLocation(progMain, "uLightDir"), lightDir);
    gl.uniform3fv(gl.getUniformLocation(progMain, "uSkyColor"), pal.sky);
    gl.uniform3fv(gl.getUniformLocation(progMain, "uGroundColor"), pal.ground);
    gl.uniform3fv(gl.getUniformLocation(progMain, "uCamPos"), eye);
    gl.uniform1f(gl.getUniformLocation(progMain, "uAlpha"), 1.0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.uniform1i(gl.getUniformLocation(progMain, "uShadowMap"), 0);

    gl.bindVertexArray(opaqueVao);
    gl.drawArrays(gl.TRIANGLES, 0, opaqueCount);

    // Draw 3D Exits, Route Ribbon, Fires, and Current Location Pin
    if (routeCount > 0) {
      const isHaz = state.routeResult && state.routeResult.best.isDangerous;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(progRoute);
      gl.uniformMatrix4fv(gl.getUniformLocation(progRoute, "uVP"), false, vp);
      gl.uniform1f(gl.getUniformLocation(progRoute, "uTime"), state.pulsePhase);
      gl.uniform3fv(
        gl.getUniformLocation(progRoute, "uPulseColor"),
        isHaz ? pal.routeWarnPulse3d : pal.routePulse3d
      );
      gl.bindVertexArray(routeVao);
      gl.drawArrays(gl.TRIANGLES, 0, routeCount);
      gl.disable(gl.BLEND);
    }

    // Draw translucent glass windows
    if (glassCount > 0) {
      gl.useProgram(progMain);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniform1f(gl.getUniformLocation(progMain, "uAlpha"), 0.52);
      gl.bindVertexArray(glassVao);
      gl.drawArrays(gl.TRIANGLES, 0, glassCount);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  // Raycast click onto 3D floor plane (y = 0)
  function pick3DFloor(clientX, clientY) {
    if (!state.lastInvVP) return null;
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
    const nearPt = Mat4.unproject(ndcX, ndcY, -1, state.lastInvVP);
    const farPt = Mat4.unproject(ndcX, ndcY, 1, state.lastInvVP);
    const dy = farPt[1] - nearPt[1];
    if (Math.abs(dy) < 1e-6) return null;
    const t = -nearPt[1] / dy;
    if (t < 0) return null;
    const wx = nearPt[0] + (farPt[0] - nearPt[0]) * t;
    const wz = nearPt[2] + (farPt[2] - nearPt[2]) * t;
    return { x: fromWorldX(wx), y: fromWorldZ(wz) };
  }

  // 3D Orbit / Pan / Pinch-to-Zoom + Click-to-Locate
  (function setup3DControls() {
    const vp = document.getElementById("viewport-3d");
    const pointers = new Map();
    let dragMode = null;
    let moved = false;
    let pinchActive = false;
    let lastPinchDist = 0;
    let lastPinchMid = null;
    let downX = 0, downY = 0;
    let lastX = 0, lastY = 0;

    vp.addEventListener("contextmenu", (e) => e.preventDefault());

    function getPinchMetrics() {
      const pts = [...pointers.values()];
      return {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1,
        mid: { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 },
      };
    }

    vp.addEventListener("pointerdown", (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      vp.setPointerCapture(e.pointerId);

      if (pointers.size === 1) {
        dragMode = e.button === 2 || e.shiftKey ? "pan" : "orbit";
        moved = false;
        pinchActive = false;
        downX = lastX = e.clientX;
        downY = lastY = e.clientY;
      } else if (pointers.size === 2) {
        pinchActive = true;
        moved = true;
        const m = getPinchMetrics();
        lastPinchDist = m.dist;
        lastPinchMid = m.mid;
      }
    });

    vp.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2 && pinchActive) {
        const m = getPinchMetrics();
        const factor = lastPinchDist / m.dist;
        state.cam3dTarget.dist = Math.min(3.2, Math.max(0.55, state.cam3dTarget.dist * factor));
        const dx = m.mid.x - lastPinchMid.x;
        const dy = m.mid.y - lastPinchMid.y;
        const panSpeed = state.cam3dTarget.dist * 0.0011;
        const cosY = Math.cos(state.cam3dTarget.yaw);
        const sinY = Math.sin(state.cam3dTarget.yaw);
        state.cam3dTarget.targetX += (-dx * cosY - dy * sinY) * panSpeed;
        state.cam3dTarget.targetZ += (dx * sinY - dy * cosY) * panSpeed;
        lastPinchDist = m.dist;
        lastPinchMid = m.mid;
        return;
      }

      if (!dragMode || pinchActive) return;
      if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
        moved = true;
        vp.classList.add("is-dragging");
        if (state.autoOrbit && dragMode === "orbit") setAutoOrbit(false);
      }
      if (!moved) return;

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      if (dragMode === "orbit") {
        state.cam3dTarget.yaw -= dx * 0.0068;
        state.cam3dTarget.pitch = Math.max(0.18, Math.min(1.55, state.cam3dTarget.pitch + dy * 0.0062));
      } else {
        const panSpeed = state.cam3dTarget.dist * 0.0012;
        const cosY = Math.cos(state.cam3dTarget.yaw);
        const sinY = Math.sin(state.cam3dTarget.yaw);
        state.cam3dTarget.targetX += (-dx * cosY - dy * sinY) * panSpeed;
        state.cam3dTarget.targetZ += (dx * sinY - dy * cosY) * panSpeed;
      }
    });

    function release3DPointer(e, isCancel) {
      const wasSingleOrbit = pointers.size === 1 && dragMode === "orbit" && !pinchActive;
      pointers.delete(e.pointerId);
      if (!isCancel && wasSingleOrbit && !moved) {
        const pt = pick3DFloor(e.clientX, e.clientY);
        if (pt && pointInPolygon(pt.x, pt.y, OUTER_FOOTPRINT)) {
          handleMapPick(pt.x, pt.y);
        }
      }
      if (pointers.size === 1) {
        const rem = [...pointers.values()][0];
        lastX = rem.x;
        lastY = rem.y;
        pinchActive = false;
      } else if (pointers.size === 0) {
        dragMode = null;
        pinchActive = false;
        vp.classList.remove("is-dragging");
      }
    }

    vp.addEventListener("pointerup", (e) => release3DPointer(e, false));
    vp.addEventListener("pointercancel", (e) => release3DPointer(e, true));

    vp.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = Math.exp(e.deltaY * 0.0012);
        state.cam3dTarget.dist = Math.min(3.2, Math.max(0.55, state.cam3dTarget.dist * factor));
      },
      { passive: false }
    );
  })();

  // --------------------------------------------------------------------------
  // 6. LOCATION SELECTION, ROUTE SUMMARY & UI CONTROLS
  // --------------------------------------------------------------------------
  const workspace = document.getElementById("workspace");
  const navPanel = document.getElementById("nav-panel");
  const btnTogglePanel = document.getElementById("btn-toggle-panel");
  const locationSelect = document.getElementById("location-select");
  const coordForm = document.getElementById("coord-form");
  const inputX = document.getElementById("input-x");
  const inputY = document.getElementById("input-y");
  const btnClearRoute = document.getElementById("btn-clear-route");
  const routeSummary = document.getElementById("route-summary");
  const summaryExitName = document.getElementById("summary-exit-name");
  const summaryStatusPill = document.getElementById("summary-status-pill");
  const summaryDistance = document.getElementById("summary-distance");
  const summaryTime = document.getElementById("summary-time");
  const summaryHazard = document.getElementById("summary-hazard");
  const exitCompare = document.getElementById("exit-compare");
  const routeError = document.getElementById("route-error");

  const zonePanel = document.getElementById("zone-panel");
  const btnToggleZonePanel = document.getElementById("btn-toggle-zone-panel");
  const zoneHazardListEl = document.getElementById("zone-hazard-list");
  const zoneStatusBadge = document.getElementById("zone-status-badge");
  const firePanel = document.getElementById("fire-panel");
  const btnToggleFirePanel = document.getElementById("btn-toggle-fire-panel");
  const fireDensitySlider = document.getElementById("fire-density");
  const fireDensityReadout = document.getElementById("fire-density-readout");
  const btnAddFire = document.getElementById("btn-add-fire");
  const addFireLabel = document.getElementById("add-fire-label");
  const btnClearFires = document.getElementById("btn-clear-fires");
  const fireListEl = document.getElementById("fire-list");
  const btnRotate = document.getElementById("btn-rotate");
  const mobileRoutePill = document.getElementById("mobile-route-pill");
  const mobileRouteText = document.getElementById("mobile-route-text");
  const mobileRouteBadge = document.getElementById("mobile-route-badge");
  const mobileSheetButtons = document.querySelectorAll("[data-sheet-btn]");
  const mobileSheetCards = document.querySelectorAll("[data-sheet]");
  const mobileZoneBadge = document.getElementById("mobile-zone-badge");
  const mobileFireBadge = document.getElementById("mobile-fire-badge");
  const mobileFireTabLabel = document.getElementById("mobile-fire-tab-label");
  const mobilePathDot = document.getElementById("mobile-path-dot");

  const modeButtons = document.querySelectorAll("[data-mode-btn]");
  const presetButtons = document.querySelectorAll("[data-preset]");
  const wallHeightSlider = document.getElementById("wall-height");
  const btnDoors = document.getElementById("btn-doors");
  const btnOrbit = document.getElementById("btn-orbit");
  const btnTheme = document.getElementById("btn-theme");
  const btnZoomIn = document.getElementById("btn-zoom-in");
  const btnZoomOut = document.getElementById("btn-zoom-out");
  const btnReset = document.getElementById("btn-reset");

  // Populate location dropdown grouped by building wing
  function populateLocationSelect() {
    const groups = new Map();
    PRESET_LOCATIONS.forEach((loc, idx) => {
      if (!groups.has(loc.group)) groups.set(loc.group, []);
      groups.get(loc.group).push({ ...loc, idx });
    });
    for (const [groupName, items] of groups.entries()) {
      const optgroup = document.createElement("optgroup");
      optgroup.label = groupName;
      for (const item of items) {
        const opt = document.createElement("option");
        opt.value = String(item.idx);
        opt.textContent = item.name;
        optgroup.appendChild(opt);
      }
      locationSelect.appendChild(optgroup);
    }
  }

  function densityLabel(val) {
    if (val <= 30) return "Low";
    if (val <= 55) return "Medium";
    if (val <= 80) return "High";
    return "Severe";
  }

  function findFireAtPoint(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const f of state.fires) {
      const s = 0.72 + 0.85 * (f.density / 100);
      const dx = x - f.x;
      const dy = y - f.y;
      // Align local coordinates with the flame icon (counter-rotated -90° when plan is rotated)
      const lx = (state.planRotated ? -dy : dx) / s;
      const ly = (state.planRotated ? dx : dy) / s;
      const inBox = lx >= -16 && lx <= 20 && ly >= -22 && ly <= 18;
      const dist = Math.hypot(dx, dy);
      if ((inBox || dist <= Math.max(16, 17 * s)) && dist < bestDist) {
        best = f;
        bestDist = dist;
      }
    }
    return best;
  }

  function isMobileLayout() {
    return window.innerWidth <= 860;
  }

  function setMobileSheet(sheetName) {
    state.mobileSheet = sheetName;
    workspace.classList.toggle("has-mobile-sheet", Boolean(sheetName));
    workspace.classList.toggle("has-top-sheet", sheetName === "path" || sheetName === "fire");
    mobileSheetCards.forEach((card) => {
      card.classList.toggle("is-mobile-open", card.dataset.sheet === sheetName);
    });
    mobileSheetButtons.forEach((btn) => {
      const active = btn.dataset.sheetBtn === sheetName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-expanded", String(active));
    });
  }

  function setPlanRotation(rotated, isManual = false) {
    if (isManual) state.rotationUserOverride = true;
    const changed = state.planRotated !== rotated;
    state.planRotated = rotated;
    const { vbW, vbH } = get2DViewBoxDims();
    planSvg.setAttribute("viewBox", `0 0 ${vbW} ${vbH}`);
    if (btnRotate) {
      btnRotate.setAttribute("aria-pressed", String(rotated));
    }
    if (changed) {
      state.cam2d = { x: 0, y: 0, zoom: 1 };
      render2DPlan();
    }
    update2DCameraTransform();
  }

  function syncAutoRotation() {
    if (state.rotationUserOverride) return;
    const portraitMobile = window.innerWidth <= 860 && window.innerHeight > window.innerWidth * 1.08;
    setPlanRotation(portraitMobile, false);
  }

  function setFirePlacementMode(active) {
    state.placingFire = active;
    btnAddFire.setAttribute("aria-pressed", String(active));
    if (addFireLabel) {
      addFireLabel.textContent = active ? "Placing" : "Add Fire";
    }
    if (mobileFireTabLabel) {
      mobileFireTabLabel.textContent = active ? "Placing" : "Fire";
    }
    mobileSheetButtons.forEach((btn) => {
      if (btn.dataset.sheetBtn === "fire") {
        btn.classList.toggle("is-placing", active);
      }
    });
    workspace.classList.toggle("is-placing-fire", active);
    if (active && isMobileLayout() && state.mobileSheet === "fire") {
      setMobileSheet(null);
    }
  }

  function handleMapPick(x, y) {
    const hitFire = findFireAtPoint(x, y);
    if (hitFire) {
      removeFireById(hitFire.id);
      return;
    }
    if (state.placingFire) {
      addFireAt(x, y, state.fireDensity);
    } else {
      setUserLocation(x, y, "");
    }
  }

  function addFireAt(x, y, density) {
    const fx = Math.round(Math.max(18, Math.min(1006, x)));
    const fy = Math.round(Math.max(24, Math.min(762, y)));
    state.fires.push({ id: state.nextFireId++, x: fx, y: fy, density });
    renderFireList();
    render2DFires();
    renderZoneHazards();
    if (state.userLoc) {
      setUserLocation(state.userLoc.x, state.userLoc.y, null);
    } else {
      rebuild3DRouteGeometry();
    }
  }

  function removeFireById(id) {
    state.fires = state.fires.filter((f) => f.id !== id);
    renderFireList();
    render2DFires();
    renderZoneHazards();
    if (state.userLoc) {
      setUserLocation(state.userLoc.x, state.userLoc.y, null);
    } else {
      rebuild3DRouteGeometry();
    }
  }

  function clearAllFires() {
    state.fires = [];
    setFirePlacementMode(false);
    renderFireList();
    render2DFires();
    renderZoneHazards();
    if (state.userLoc) {
      setUserLocation(state.userLoc.x, state.userLoc.y, null);
    } else {
      rebuild3DRouteGeometry();
    }
  }

  function renderZoneHazards() {
    if (!zoneHazardListEl) return;
    const stats = computeZoneHazards(state.fires);
    const maxHaz = stats.reduce((m, s) => Math.max(m, s.hazard), 0);
    const affectedCount = stats.filter((s) => s.hazard > 0.2).length;

    if (zoneStatusBadge) {
      zoneStatusBadge.hidden = affectedCount === 0;
      zoneStatusBadge.classList.toggle("is-danger", maxHaz >= 150);
      zoneStatusBadge.textContent = `${affectedCount}/8`;
    }
    if (mobileZoneBadge) {
      mobileZoneBadge.hidden = affectedCount === 0;
      mobileZoneBadge.classList.toggle("is-danger", maxHaz >= 150);
      mobileZoneBadge.textContent = `${affectedCount}`;
    }
    if (mobileFireBadge) {
      mobileFireBadge.hidden = state.fires.length === 0;
      mobileFireBadge.textContent = String(state.fires.length);
    }

    const barScale = Math.max(300, maxHaz);
    zoneHazardListEl.innerHTML = "";
    for (const { zone, hazard } of stats) {
      const card = document.createElement("div");
      card.className = "zone-card";
      if (hazard >= 150) card.classList.add("is-danger");
      else if (hazard > 0.2) card.classList.add("is-warn");
      card.style.setProperty("--zone-swatch", zone.swatch);
      const pct = hazard > 0.2 ? Math.min(100, Math.max(8, (hazard / barScale) * 100)) : 0;
      card.style.setProperty("--zone-pct", `${pct.toFixed(1)}%`);
      card.title = `${zone.name}: ${hazard.toFixed(1)}`;
      card.setAttribute("aria-label", `${zone.name} hazard ${hazard.toFixed(1)}`);

      const left = document.createElement("span");
      left.className = "zone-card-left";
      const dot = document.createElement("span");
      dot.className = "zone-swatch";
      const nameEl = document.createElement("span");
      nameEl.className = "zone-name";
      nameEl.textContent = zone.name.replace("Zone ", "Z");
      left.appendChild(dot);
      left.appendChild(nameEl);

      const valEl = document.createElement("strong");
      valEl.className = "zone-value";
      valEl.textContent = hazard.toFixed(1);

      card.appendChild(left);
      card.appendChild(valEl);

      card.addEventListener("mouseenter", () => {
        const poly = zoneSvgPolys.get(zone.id);
        if (poly) poly.classList.add("is-highlighted");
      });
      card.addEventListener("mouseleave", () => {
        const poly = zoneSvgPolys.get(zone.id);
        if (poly) poly.classList.remove("is-highlighted");
      });

      zoneHazardListEl.appendChild(card);
    }
  }

  function renderFireList() {
    fireListEl.innerHTML = "";
    const hasFires = state.fires.length > 0;
    fireListEl.hidden = !hasFires;
    btnClearFires.hidden = !hasFires;

    state.fires.forEach((f, idx) => {
      const chip = document.createElement("span");
      chip.className = "fire-chip";
      chip.title = `Fire ${idx + 1} · ${f.density}%`;
      chip.textContent = `${f.density}%`;
      const rm = document.createElement("button");
      rm.type = "button";
      rm.title = "Remove fire";
      rm.setAttribute("aria-label", `Remove Fire ${idx + 1}`);
      rm.textContent = "×";
      rm.addEventListener("click", () => removeFireById(f.id));
      chip.appendChild(rm);
      fireListEl.appendChild(chip);
    });
  }

  fireDensitySlider.addEventListener("input", () => {
    state.fireDensity = parseInt(fireDensitySlider.value, 10);
    fireDensityReadout.textContent = `${state.fireDensity}%`;
  });

  btnAddFire.addEventListener("click", () => {
    setFirePlacementMode(!state.placingFire);
  });

  btnClearFires.addEventListener("click", clearAllFires);

  function setUserLocation(x, y, selectValue = null) {
    routeError.hidden = true;
    const clampedX = Math.max(15, Math.min(1008, x));
    const clampedY = Math.max(22, Math.min(764, y));

    if (!pointInPolygon(clampedX, clampedY, OUTER_FOOTPRINT)) {
      routeError.textContent = "Point is outside the building footprint.";
      routeError.hidden = false;
      return;
    }

    const res = computeRoutesToExits(clampedX, clampedY, state.fires);
    if (!res || !res.best.reachable) {
      routeError.textContent = "No walkable route from this enclosed spot.";
      routeError.hidden = false;
      return;
    }

    state.userLoc = { x: res.start[0], y: res.start[1] };
    state.routeResult = res;

    inputX.value = Math.round(state.userLoc.x);
    inputY.value = Math.round(state.userLoc.y);
    if (selectValue !== null) {
      locationSelect.value = selectValue;
    }

    // Update route summary metrics & safety/hazard comparison
    const bestM = res.best.lengthPx / PIXELS_PER_METER;
    const walkSec = Math.max(1, Math.round(bestM / WALK_SPEED_MPS));
    const isHaz = res.best.isDangerous;

    routeSummary.classList.toggle("is-hazardous", isHaz);
    const shortExit = (ex) => (ex.id === "exit-nw" ? "Exit 1 · NW" : "Exit 2 · SE");
    summaryExitName.textContent = shortExit(res.best.exit);
    summaryStatusPill.textContent = isHaz ? "Safer" : "Safe";
    summaryDistance.textContent = `${bestM.toFixed(1)}m`;
    summaryTime.textContent = `${walkSec}s`;
    summaryHazard.textContent = res.best.hazard.toFixed(1);

    const alt = res.all[1];
    if (alt && alt.reachable) {
      const altM = alt.lengthPx / PIXELS_PER_METER;
      if (res.bothDangerous) {
        exitCompare.textContent = `${shortExit(alt.exit)} · ${altM.toFixed(1)}m · ${alt.hazard.toFixed(1)}`;
      } else if (alt.isDangerous) {
        exitCompare.textContent = `${shortExit(alt.exit)} · Risk ${alt.hazard.toFixed(1)}`;
      } else {
        exitCompare.textContent = `${shortExit(alt.exit)} · +${(altM - bestM).toFixed(1)}m`;
      }
    } else {
      exitCompare.textContent = "";
    }
    routeSummary.hidden = false;
    if (mobileRoutePill && mobileRouteText && mobileRouteBadge) {
      mobileRoutePill.hidden = false;
      mobileRoutePill.classList.toggle("is-hazardous", isHaz);
      mobileRouteText.textContent = `${shortExit(res.best.exit)} · ${bestM.toFixed(1)}m`;
      mobileRouteBadge.textContent = isHaz ? "Safer" : "Safe";
    }
    if (mobilePathDot) {
      mobilePathDot.hidden = false;
      mobilePathDot.classList.toggle("is-hazardous", isHaz);
    }

    render2DRouteOverlay();
    rebuild3DRouteGeometry();
  }

  function clearRoute() {
    state.userLoc = null;
    state.routeResult = null;
    locationSelect.value = "";
    inputX.value = "";
    inputY.value = "";
    routeSummary.hidden = true;
    routeError.hidden = true;
    if (mobileRoutePill) mobileRoutePill.hidden = true;
    if (mobilePathDot) mobilePathDot.hidden = true;
    render2DRouteOverlay();
    rebuild3DRouteGeometry();
  }

  locationSelect.addEventListener("change", () => {
    if (!locationSelect.value) return;
    const loc = PRESET_LOCATIONS[Number(locationSelect.value)];
    if (loc) setUserLocation(loc.x, loc.y, locationSelect.value);
  });

  coordForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const x = parseFloat(inputX.value);
    const y = parseFloat(inputY.value);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      routeError.textContent = "Enter valid X and Y coordinates or select a location.";
      routeError.hidden = false;
      return;
    }
    setUserLocation(x, y, "");
  });

  btnClearRoute.addEventListener("click", clearRoute);

  btnTogglePanel.addEventListener("click", () => {
    if (isMobileLayout()) {
      setMobileSheet(null);
      return;
    }
    const collapsed = navPanel.classList.toggle("is-collapsed");
    btnTogglePanel.setAttribute("aria-expanded", String(!collapsed));
  });

  btnToggleZonePanel.addEventListener("click", () => {
    if (isMobileLayout()) {
      setMobileSheet(null);
      return;
    }
    const collapsed = zonePanel.classList.toggle("is-collapsed");
    btnToggleZonePanel.setAttribute("aria-expanded", String(!collapsed));
  });

  btnToggleFirePanel.addEventListener("click", () => {
    if (isMobileLayout()) {
      setMobileSheet(null);
      return;
    }
    const collapsed = firePanel.classList.toggle("is-collapsed");
    btnToggleFirePanel.setAttribute("aria-expanded", String(!collapsed));
  });

  mobileSheetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.sheetBtn;
      setMobileSheet(state.mobileSheet === target ? null : target);
    });
  });

  if (mobileRoutePill) {
    mobileRoutePill.addEventListener("click", () => {
      setMobileSheet(state.mobileSheet === "path" ? null : "path");
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.mobileSheet) {
      setMobileSheet(null);
    }
  });

  if (btnRotate) {
    btnRotate.addEventListener("click", () => {
      setPlanRotation(!state.planRotated, true);
    });
  }

  function setMode(mode) {
    state.mode = mode;
    workspace.dataset.mode = mode;
    modeButtons.forEach((btn) => {
      const active = btn.dataset.modeBtn === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    resizeCanvas();
  }

  function setPreset(name) {
    const p = PRESETS_3D[name];
    if (!p) return;
    state.preset = name;
    Object.assign(state.cam3dTarget, p);
    presetButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.preset === name);
    });
  }

  function setAutoOrbit(enabled) {
    state.autoOrbit = enabled;
    btnOrbit.setAttribute("aria-pressed", String(enabled));
  }

  modeButtons.forEach((btn) => btn.addEventListener("click", () => setMode(btn.dataset.modeBtn)));
  presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setAutoOrbit(false);
      setPreset(btn.dataset.preset);
    });
  });

  wallHeightSlider.addEventListener("input", () => {
    state.wallHeightScale = parseFloat(wallHeightSlider.value);
    rebuild3DGeometry();
    rebuild3DRouteGeometry();
  });

  btnDoors.addEventListener("click", () => {
    state.doorsOpen = !state.doorsOpen;
    btnDoors.setAttribute("aria-pressed", String(state.doorsOpen));
  });

  btnOrbit.addEventListener("click", () => setAutoOrbit(!state.autoOrbit));

  btnTheme.addEventListener("click", () => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const osDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const target = isDarkScheme() ? "light" : "dark";
    const matchesOs = (target === "dark") === osDark;

    try {
      if (matchesOs) localStorage.removeItem("color-scheme");
      else localStorage.setItem("color-scheme", target);
    } catch {}

    meta.content = matchesOs ? "light dark" : target;
    render2DPlan();
    rebuild3DGeometry();
    rebuild3DRouteGeometry();
  });

  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      render2DPlan();
      rebuild3DGeometry();
      rebuild3DRouteGeometry();
    });
  }

  btnZoomIn.addEventListener("click", () => {
    if (state.mode !== "3d") {
      state.cam2d.zoom = Math.min(6, state.cam2d.zoom * 1.22);
      update2DCameraTransform();
    }
    if (state.mode !== "2d") {
      state.cam3dTarget.dist = Math.max(0.55, state.cam3dTarget.dist * 0.84);
    }
  });

  btnZoomOut.addEventListener("click", () => {
    if (state.mode !== "3d") {
      state.cam2d.zoom = Math.max(0.45, state.cam2d.zoom / 1.22);
      update2DCameraTransform();
    }
    if (state.mode !== "2d") {
      state.cam3dTarget.dist = Math.min(3.2, state.cam3dTarget.dist * 1.19);
    }
  });

  btnReset.addEventListener("click", () => {
    setAutoOrbit(false);
    state.rotationUserOverride = false;
    syncAutoRotation();
    state.cam2d = { x: 0, y: 0, zoom: 1 };
    update2DCameraTransform();
    setPreset("iso");
    state.wallHeightScale = 1.0;
    wallHeightSlider.value = "1";
    rebuild3DGeometry();
    rebuild3DRouteGeometry();
  });

  function handleViewportResize() {
    resizeCanvas();
    syncAutoRotation();
    if (!isMobileLayout() && state.mobileSheet) {
      setMobileSheet(null);
    }
  }

  window.addEventListener("resize", handleViewportResize);
  window.addEventListener("orientationchange", handleViewportResize);

  // Main animation loop
  let lastTime = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    state.pulsePhase += dt;

    if (state.autoOrbit && state.mode !== "2d") {
      state.cam3dTarget.yaw += dt * 0.28;
    }

    const damp = 1 - Math.exp(-10 * dt);
    state.cam3d.yaw += (state.cam3dTarget.yaw - state.cam3d.yaw) * damp;
    state.cam3d.pitch += (state.cam3dTarget.pitch - state.cam3d.pitch) * damp;
    state.cam3d.dist += (state.cam3dTarget.dist - state.cam3d.dist) * damp;
    state.cam3d.targetX += (state.cam3dTarget.targetX - state.cam3d.targetX) * damp;
    state.cam3d.targetZ += (state.cam3dTarget.targetZ - state.cam3d.targetZ) * damp;

    const targetDoor = state.doorsOpen ? 1.0 : 0.0;
    if (Math.abs(targetDoor - state.doorAnim) > 0.001) {
      state.doorAnim += (targetDoor - state.doorAnim) * (1 - Math.exp(-12 * dt));
      if (Math.abs(targetDoor - state.doorAnim) <= 0.002) state.doorAnim = targetDoor;
      update2DDoors(state.doorAnim);
      rebuild3DGeometry();
    }

    render3D();
    requestAnimationFrame(tick);
  }

  // Boot
  buildNavigationGrid();
  buildZoneSamples();
  populateLocationSelect();
  syncAutoRotation();
  render2DPlan();
  renderZoneHazards();
  update2DCameraTransform();
  initWebGL();
  setMode("2d");
  requestAnimationFrame(tick);
})();
