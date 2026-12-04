// STARWAKE — Chart the Drifting Void.
// World constants and the eight survey sites of the Veyl Reach.
// Every number here is a design choice for this game alone: a slow,
// drifting ship, a 6-minute survey window, and fuel that makes a route
// a decision instead of a straight line.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const WORLD_WIDTH = 5200;
export const WORLD_HEIGHT = 3800;
export const STEP = 1 / 60;

export const SURVEY_WINDOW_SECONDS = 360;
export const SCAN_RANGE = 460;
export const SCAN_SECONDS = 1.2;
export const CHART_POINTS = 100;

export const SHIP_THRUST = 260;
export const SHIP_BOOST = 520;
export const SHIP_TURN = 3.4;
export const SHIP_DRAG = 0.35;
export const SHIP_BRAKE = 1.6;
export const SHIP_RADIUS = 16;

export const FUEL_MAX = 100;
export const FUEL_THRUST_PER_SECOND = 6;
export const FUEL_BOOST_PER_SECOND = 15;
export const HULL_MAX = 100;

export const STAR = { x: 2600, y: 1900, radius: 230, flareRadius: 560 };
export const FLARE_FIRST_AT = 70;
export const FLARE_PERIOD = 78;
export const FLARE_WARN_SECONDS = 5;
export const FLARE_SECONDS = 10;
export const FLARE_DAMAGE_PER_SECOND = 3;

export const ASTEROID_COUNT = 26;
export const ASTEROID_DAMAGE = 9;

// A site is worth reaching: charting it pays survey points, a cargo
// figure for the manifest, and a line in the discovery log.
export const SITE_DEFS = [
  {
    id: 'haven',
    name: 'Haven Ring',
    kind: 'station',
    x: 620, y: 640, radius: 110,
    color: '#8fd8ff',
    blurb: 'Supply ring — refuel and repair here.',
    survey: 'Dock manifest filed. Tanks topped, hull patched.',
    cargo: { fuel: 100 },
  },
  {
    id: 'emberfall',
    name: 'Emberfall',
    kind: 'planet',
    x: 1560, y: 780, radius: 150,
    color: '#ff7a3c',
    blurb: 'A lava world, still cooling from its birth.',
    survey: 'Basalt plains under a sulphur sky. Ore veins mapped.',
    cargo: { ore: 8 },
  },
  {
    id: 'tideglass',
    name: 'Tideglass',
    kind: 'planet',
    x: 2650, y: 560, radius: 170,
    color: '#3fb7ff',
    blurb: 'One ocean, no shore, and tides a kilometre high.',
    survey: 'Water ice sampled from the polar shelf. Drinkable.',
    cargo: { ice: 10 },
  },
  {
    id: 'gorm',
    name: 'Gorm',
    kind: 'giant',
    x: 4020, y: 860, radius: 260,
    color: '#e8b34b',
    blurb: 'Gas giant — skim its clouds for helium-3.',
    survey: 'Cloud scoops full. Helium-3 tanks humming.',
    cargo: { helium: 12 },
  },
  {
    id: 'choir',
    name: 'Hollow Choir',
    kind: 'derelict',
    x: 4680, y: 1960, radius: 120,
    color: '#b9a7ff',
    blurb: 'A silent derelict, singing on a dead frequency.',
    survey: 'Relic shards recovered from the chapel deck.',
    cargo: { relics: 4 },
  },
  {
    id: 'vigil',
    name: 'Pale Vigil',
    kind: 'moon',
    x: 3450, y: 2560, radius: 120,
    color: '#cfe8ff',
    blurb: 'An ice moon keeping watch over the dark.',
    survey: 'Ancient ice cores drilled. Bubbles of old air.',
    cargo: { ice: 8 },
  },
  {
    id: 'belt',
    name: 'Shattered Belt',
    kind: 'field',
    x: 1650, y: 2750, radius: 300,
    color: '#a8a29a',
    blurb: 'A broken world, still falling apart.',
    survey: 'Rich ore seams in the slow tumbling rock.',
    cargo: { ore: 10 },
  },
  {
    id: 'veyl',
    name: 'Veyl Prime',
    kind: 'planet',
    x: 780, y: 3050, radius: 190,
    color: '#58d68a',
    blurb: 'A garden world — the reason this survey exists.',
    survey: 'Green valleys, open water. A home, if we want it.',
    cargo: { relics: 6 },
  },
];

export const CARGO_LABELS = {
  helium: 'HELIUM-3',
  ice: 'WATER ICE',
  ore: 'ORE',
  relics: 'RELICS',
};

export const INTRO_LINES = [
  'Survey pilot, this is the Veyl Reach — eight sites, one window.',
  'Chart every site before the window closes. Mind your fuel.',
  'Haven Ring refuels you. Gorm\'s clouds refill helium-3 tanks.',
];
