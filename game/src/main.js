// Astra Surveyor — bootstrap and the game loop. Owns the game state, the
// rules that make a route a decision (fuel, the clock, flares, the belt),
// and the camera. Rendering lives in render.js, the world in world.js.
import { CONFIG } from './config.js';
import { createWorld, updateWorld, nearestSurveyTarget } from './world.js';
import { createShip, updateShip } from './ship.js';
import { createInput, consumeClick, consumeWheel } from './input.js';
import { createLog, logAdd } from './log.js';
import {
  createAudio, playScanPing, playDiscovery, playThud, playCoin, playAlarm,
  setThrustSound, toggleMute,
} from './audio.js';
import { render } from './render.js';
import { readShotParams, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

const { shot, seed } = readShotParams();
const world = createWorld(seed);
const station = world.station;

const state = {
  screen: 'title', // title | playing | over | complete
  world,
  ship: createShip(station.x + 90, station.y + 40),
  camera: { x: station.x + 90, y: station.y + 40, zoom: CONFIG.camera.zoomStart },
  log: createLog(),
  audio: createAudio(),
  ore: 0,
  data: 0,
  credits: CONFIG.credits.start,
  elapsed: 0,
  timeLeft: CONFIG.missionSeconds,
  scan: null, // {planet, progress}
  scanTarget: null,
  flare: null, // {warn, active, endsAt}
  docking: false,
  endReason: '',
  score: 0,
  flareIndex: 0,
  flareWarned: false,
  shotStaged: false, // a screenshot staging keeps its scan meter on screen
};

const input = createInput(canvas);

function screenToWorld(sx, sy) {
  const cam = state.camera;
  return {
    x: cam.x + (sx - CONFIG.canvasWidth / 2) / cam.zoom,
    y: cam.y + (sy - CONFIG.canvasHeight / 2) / cam.zoom,
  };
}

function resetGame(newSeed) {
  const w = createWorld(newSeed);
  state.world = w;
  state.ship = createShip(w.station.x + 90, w.station.y + 40);
  state.camera = { x: state.ship.x, y: state.ship.y, zoom: CONFIG.camera.zoomStart };
  state.log = createLog();
  state.ore = 0;
  state.data = 0;
  state.credits = CONFIG.credits.start;
  state.elapsed = 0;
  state.timeLeft = CONFIG.missionSeconds;
  state.scan = null;
  state.scanTarget = null;
  state.flare = null;
  state.docking = false;
  state.endReason = '';
  state.score = 0;
  state.flareIndex = 0;
  state.flareWarned = false;
  state.screen = 'playing';
  logAdd(state.log, 0, 'Launched from Lantern Gate. Chart all six worlds before the clock runs out.', 'info');
}

function computeScore() {
  const surveyed = state.world.planets.filter((p) => p.surveyed).length;
  return (
    state.data * 10 +
    state.ore * 2 +
    state.credits +
    Math.ceil(state.ship.fuel) +
    surveyed * 25 +
    Math.ceil(state.timeLeft)
  );
}

function endGame(complete, reason) {
  state.screen = complete ? 'complete' : 'over';
  state.endReason = reason;
  state.score = computeScore();
  state.scan = null;
  setThrustSound(state.audio, false);
}

function startSurvey(planet) {
  state.scan = { planet, progress: 0 };
  playScanPing(state.audio);
}

function finishSurvey(planet) {
  planet.surveyed = true;
  state.ore += planet.ore;
  state.data += planet.data;
  state.ship.fuel = Math.max(0, state.ship.fuel - CONFIG.fuel.scanCost);
  logAdd(state.log, state.elapsed, `Surveyed ${planet.name} — ${planet.site}. +${planet.data} data, +${planet.ore}t ore.`, 'discovery');
  logAdd(state.log, state.elapsed, planet.siteText, 'info');
  playDiscovery(state.audio);
  state.scan = null;
  const surveyed = state.world.planets.filter((p) => p.surveyed).length;
  if (surveyed >= state.world.planets.length) {
    endGame(true, 'All six worlds charted — the Vela Reach atlas is complete.');
  }
}

function updateFlare(dt) {
  const at = CONFIG.flareAt[state.flareIndex];
  if (at === undefined) return;
  if (!state.flare && state.elapsed >= at - 10 && !state.flareWarned) {
    state.flareWarned = true;
    state.flare = { warn: true, active: false, endsAt: at + CONFIG.flareDuration };
    logAdd(state.log, state.elapsed, 'Solar flare warning — Vela Prime is flaring. Shelter near Lantern Gate.', 'warn');
    playAlarm(state.audio);
  }
  if (state.flare && state.flare.warn && state.elapsed >= at) {
    state.flare.warn = false;
    state.flare.active = true;
  }
  if (state.flare && state.flare.active) {
    const nearStation = Math.hypot(state.ship.x - station.x, state.ship.y - station.y) < 260;
    if (!nearStation) {
      state.ship.hull = Math.max(0, state.ship.hull - CONFIG.hull.flarePerSecond * dt);
    }
    if (state.elapsed >= state.flare.endsAt) {
      state.flare = null;
      state.flareIndex += 1;
      state.flareWarned = false;
      logAdd(state.log, state.elapsed, 'Flare passed. Hull holding.', 'info');
    }
  }
}

function updatePlaying(dt) {
  state.elapsed += dt;
  state.timeLeft = Math.max(0, CONFIG.missionSeconds - state.elapsed);
  updateWorld(state.world, dt);
  updateShip(state.ship, input, dt, state.elapsed);
  setThrustSound(state.audio, state.ship.thrusting);

  // Mouse: click sets a nav target — a planet, or a point in empty space.
  const click = consumeClick(input);
  if (click) {
    const w = screenToWorld(click.x, click.y);
    let target = null;
    for (const p of state.world.planets) {
      if (Math.hypot(p.x - w.x, p.y - w.y) < p.radius + 24) {
        target = { x: p.x, y: p.y, label: p.name };
        break;
      }
    }
    if (!target && Math.hypot(station.x - w.x, station.y - w.y) < station.radius + 30) {
      target = { x: station.x, y: station.y, label: station.name };
    }
    state.ship.navTarget = target || { x: w.x, y: w.y, label: 'waypoint' };
  }
  const wheel = consumeWheel(input);
  if (wheel !== 0) {
    state.camera.zoom = Math.min(
      CONFIG.camera.zoomMax,
      Math.max(CONFIG.camera.zoomMin, state.camera.zoom * (wheel > 0 ? 0.92 : 1.09)),
    );
  }

  // Survey: hold E near an unsurveyed planet.
  const target = nearestSurveyTarget(state.world, state.ship.x, state.ship.y);
  state.scanTarget = target && target.distance < CONFIG.scan.range ? target : null;
  if (state.scanTarget && input.keys.has('KeyE')) {
    if (!state.scan || state.scan.planet !== state.scanTarget.planet) {
      startSurvey(state.scanTarget.planet);
    }
    state.scan.progress += dt / CONFIG.scan.seconds;
    if (state.scan.progress >= 1) finishSurvey(state.scan.planet);
  } else if (state.scan && !state.shotStaged) {
    state.scan = null;
  }

  // Gas-giant scooping: free fuel inside Thistledown's reach, slow and close.
  const thistle = state.world.planets.find((p) => p.scoop);
  if (thistle) {
    const d = Math.hypot(thistle.x - state.ship.x, thistle.y - state.ship.y) - thistle.radius;
    if (d < 60 && state.ship.fuel < CONFIG.fuel.max) {
      state.ship.fuel = Math.min(CONFIG.fuel.max, state.ship.fuel + CONFIG.fuel.scoopPerSecond * dt);
    }
  }

  // Docking at Lantern Gate: F refuels and repairs for credits.
  const dockDist = Math.hypot(state.ship.x - station.x, state.ship.y - station.y);
  state.docking = dockDist < CONFIG.dock.range;
  if (state.docking && input.keys.has('KeyF')) {
    const needFuel = CONFIG.fuel.max - state.ship.fuel;
    const needHull = CONFIG.hull.max - state.ship.hull;
    if (needFuel > 0.5 && state.credits > 0) {
      const buy = Math.min(needFuel, CONFIG.fuel.dockRefuelPerSecond * dt, state.credits / CONFIG.credits.fuelPricePerUnit);
      state.ship.fuel += buy;
      state.credits -= buy * CONFIG.credits.fuelPricePerUnit;
    }
    if (needHull > 0.5 && state.credits > 0) {
      const fix = Math.min(needHull, 12 * dt, state.credits / CONFIG.credits.repairPricePerUnit);
      state.ship.hull += fix;
      state.credits -= fix * CONFIG.credits.repairPricePerUnit;
    }
  }
  // Selling ore at the gate happens automatically while docked.
  if (state.docking && state.ore > 0) {
    const sold = Math.min(state.ore, 20 * dt);
    state.ore -= sold;
    state.credits += sold * CONFIG.credits.orePrice;
    if (Math.random() < dt * 2) playCoin(state.audio);
  }

  // Asteroid collisions.
  for (const a of state.world.asteroids) {
    const d = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
    if (d < a.radius + CONFIG.ship.radius && state.elapsed >= state.ship.invulnerableUntil) {
      state.ship.hull = Math.max(0, state.ship.hull - CONFIG.hull.asteroidHit);
      state.ship.invulnerableUntil = state.elapsed + 1.5;
      // Bounce off the rock.
      const nx = (state.ship.x - a.x) / (d || 1);
      const ny = (state.ship.y - a.y) / (d || 1);
      state.ship.vx = nx * 160;
      state.ship.vy = ny * 160;
      logAdd(state.log, state.elapsed, `Asteroid strike! Hull -${CONFIG.hull.asteroidHit}.`, 'warn');
      playThud(state.audio);
    }
  }

  updateFlare(dt);

  // Camera follows the ship.
  state.camera.x += (state.ship.x - state.camera.x) * Math.min(1, dt * 4);
  state.camera.y += (state.ship.y - state.camera.y) * Math.min(1, dt * 4);

  // End conditions.
  if (state.ship.hull <= 0) {
    endGame(false, 'Hull breached — the Kestrel drifts silent among the rocks.');
  } else if (state.ship.fuel <= 0 && Math.hypot(state.ship.vx, state.ship.vy) < 12) {
    endGame(false, 'Out of fuel, adrift far from Lantern Gate. The atlas stays unfinished.');
  } else if (state.timeLeft <= 0) {
    endGame(false, 'The mission clock ran out with worlds still uncharted.');
  }
}

input.onKey = (code) => {
  if (code === 'KeyM') {
    const muted = toggleMute(state.audio);
    logAdd(state.log, state.elapsed, muted ? 'Sound muted.' : 'Sound on.', 'info');
    return;
  }
  if (state.screen === 'title' && (code === 'Enter' || code === 'Space')) {
    resetGame((Math.random() * 1e9) | 0);
    return;
  }
  if ((state.screen === 'over' || state.screen === 'complete') && code === 'KeyR') {
    resetGame((Math.random() * 1e9) | 0);
  }
};

// Screenshot staging: a fixed seed and a chosen moment of the game. The
// staging sets the camera itself; the caller must not move it afterwards.
if (shot) {
  stageShot(state, shot);
} else {
  logAdd(state.log, 0, 'Welcome aboard the SS Kestrel. Press ENTER to launch.', 'info');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.screen === 'playing') updatePlaying(dt);
  else updateWorld(state.world, dt);
  render(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
