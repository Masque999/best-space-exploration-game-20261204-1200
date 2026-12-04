// Astra Surveyor — the Vela Reach star system. Six original planets, each with
// one survey site worth reaching, plus the Lantern Gate home station, a drifting
// asteroid belt and the star Vela Prime at the centre. Planets orbit slowly, so
// a route planned now is not the route flown in a minute.
import { CONFIG } from './config.js';
import { makeRandom, range, pick } from './random.js';

const PLANET_DEFS = [
  {
    name: 'Cindral', kind: 'lava world', radius: 52,
    colors: ['#ff7a2f', '#c22e12', '#ffb347'],
    site: 'Obsidian Flows', siteText: 'Rivers of glassy obsidian run cold under a black crust — a forge world frozen mid-pour.',
    ore: 14, data: 12, orbit: 320, speed: 0.021,
  },
  {
    name: 'Pelagia', kind: 'ocean world', radius: 66,
    colors: ['#1e6fd9', '#0d3a6e', '#7fd4ff'],
    site: 'Abyssal Choir', siteText: 'A low song rises from the deep trenches. No source found — the whole ocean hums in key.',
    ore: 8, data: 22, orbit: 560, speed: 0.014,
  },
  {
    name: 'Thistledown', kind: 'gas giant', radius: 96,
    colors: ['#d9a05b', '#8a5a2b', '#f2d8a0'],
    site: 'Storm Eye', siteText: 'A storm wider than Cindral has raged for a century. Its rim bleeds hydrogen — free fuel, if you dare.',
    ore: 6, data: 16, orbit: 830, speed: 0.009, scoop: true,
  },
  {
    name: 'Ferrum', kind: 'iron world', radius: 48,
    colors: ['#8c7b6d', '#4a3d33', '#c9b8a3'],
    site: 'Rust Reliquary', siteText: 'A derelict ring station, dead a hundred years, its vaults still sealed. Someone left in a hurry.',
    ore: 20, data: 14, orbit: 1060, speed: 0.007,
  },
  {
    name: 'Nyx Veil', kind: 'ice world', radius: 58,
    colors: ['#bfe3ff', '#5b7fa6', '#ffffff'],
    site: 'Frozen Archive', siteText: 'A monolith under the ice, older than the system. It answers pings with prime numbers.',
    ore: 10, data: 26, orbit: 1290, speed: 0.005,
  },
  {
    name: 'Aurora Deep', kind: 'ringed world', radius: 70,
    colors: ['#7a5fd0', '#3d2b7a', '#c9b8ff'],
    site: 'Ring Shepherds', siteText: 'Shepherd moons herd the rings like sheepdogs. Their orbits spell a warning in old cartographer code.',
    ore: 12, data: 20, orbit: 1520, speed: 0.004,
  },
];

export function createWorld(seed) {
  const rng = makeRandom(seed);
  const cx = CONFIG.star.x;
  const cy = CONFIG.star.y;
  const planets = PLANET_DEFS.map((def, i) => {
    const angle = range(rng, 0, Math.PI * 2);
    return {
      ...def,
      angle,
      orbitRadius: def.orbit,
      orbitSpeed: def.speed * (rng() > 0.5 ? 1 : -1),
      x: cx + Math.cos(angle) * def.orbit,
      y: cy + Math.sin(angle) * def.orbit,
      surveyed: false,
      seedOffset: range(rng, 0, Math.PI * 2),
      id: i,
    };
  });
  // The home station sits just outside the star's glare.
  const station = {
    name: 'Lantern Gate', x: cx + 240, y: cy - 60, radius: 26,
  };
  // Asteroids drift in a loose belt between Pelagia and Thistledown.
  const asteroids = [];
  for (let i = 0; i < CONFIG.asteroids; i++) {
    const a = range(rng, 0, Math.PI * 2);
    const r = range(rng, 640, 800);
    asteroids.push({
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
      vx: range(rng, -14, 14),
      vy: range(rng, -14, 14),
      radius: range(rng, 8, 22),
      spin: range(rng, -0.6, 0.6),
      angle: range(rng, 0, Math.PI * 2),
      shade: pick(rng, ['#6b6259', '#7d7468', '#574f45']),
    });
  }
  // Background stars, fixed to the world so the camera parallax reads.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: range(rng, 0, CONFIG.worldWidth),
      y: range(rng, 0, CONFIG.worldHeight),
      size: range(rng, 0.6, 2.2),
      depth: range(rng, 0.3, 1),
      twinkle: range(rng, 0, Math.PI * 2),
    });
  }
  return { seed, planets, station, asteroids, stars, cx, cy };
}

export function updateWorld(world, dt) {
  for (const p of world.planets) {
    p.angle += p.orbitSpeed * dt;
    p.x = world.cx + Math.cos(p.angle) * p.orbitRadius;
    p.y = world.cy + Math.sin(p.angle) * p.orbitRadius;
  }
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    if (a.x < 0) a.x += CONFIG.worldWidth;
    if (a.x > CONFIG.worldWidth) a.x -= CONFIG.worldWidth;
    if (a.y < 0) a.y += CONFIG.worldHeight;
    if (a.y > CONFIG.worldHeight) a.y -= CONFIG.worldHeight;
  }
}

export function nearestSurveyTarget(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(p.x - x, p.y - y) - p.radius;
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best === null ? null : { planet: best, distance: bestDist };
}
