// Astra Surveyor — screenshot staging. The kit asks for real renders of the
// game's own code, so each shot is the live game with its state set to a
// chosen moment: ?shot=start shows the title, ?shot=play a busy mid-mission
// survey, ?shot=end the completed chart. The seed is fixed, so the shots are
// reproducible. Nothing here edits pixels; it only plays the game.
import { CONFIG } from './config.js';
import { logAdd } from './log.js';

export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot') || null, seed: Number(q.get('seed') || '7') };
}

export function stageShot(state, shot) {
  const ship = state.ship;
  const world = state.world;
  if (shot === 'start') {
    state.screen = 'title';
    // Pull the camera back to the whole system so the title sits over the
    // star map instead of on top of the star.
    state.camera.x = CONFIG.star.x;
    state.camera.y = CONFIG.star.y;
    state.camera.zoom = 0.5;
    return;
  }
  if (shot === 'play') {
    state.screen = 'playing';
    // Put the Kestrel beside Pelagia, mid-survey, with a log that already
    // tells a story.
    const pelagia = world.planets.find((p) => p.name === 'Pelagia');
    const cindral = world.planets.find((p) => p.name === 'Cindral');
    const thistle = world.planets.find((p) => p.name === 'Thistledown');
    cindral.surveyed = true;
    thistle.surveyed = true;
    ship.x = pelagia.x + pelagia.radius + 120;
    ship.y = pelagia.y - 40;
    ship.angle = Math.PI;
    ship.fuel = 62;
    ship.hull = 84;
    state.ore = 18;
    state.data = 34;
    state.credits = 73;
    state.elapsed = 214;
    state.timeLeft = CONFIG.missionSeconds - 214;
    state.scan = { planet: pelagia, progress: 0.62 };
    state.shotStaged = true;
    state.flareIndex = 2; // the 90 s and 210 s flares are already past at 214 s
    logAdd(state.log, 42, 'Surveyed Cindral — Obsidian Flows. Glass rivers, cold forge.', 'discovery');
    logAdd(state.log, 118, 'Scooped hydrogen at Thistledown. Free fuel.', 'discovery');
    logAdd(state.log, 186, 'Asteroid grazed the hull near the belt. -9 hull.', 'warn');
    logAdd(state.log, 214, 'Pelagia in range — Abyssal Choir singing. Surveying…', 'info');
    state.camera.x = ship.x;
    state.camera.y = ship.y;
    return;
  }
  if (shot === 'end') {
    state.screen = 'complete';
    for (const p of world.planets) p.surveyed = true;
    ship.x = world.planets[5].x + 140;
    ship.y = world.planets[5].y - 60;
    state.ore = 74;
    state.data = 110;
    state.credits = 186;
    state.elapsed = 431;
    state.timeLeft = CONFIG.missionSeconds - 431;
    state.score = 110 * 10 + 74 * 2 + 186 + 49;
    state.endReason = 'All six worlds charted — the Vela Reach atlas is complete.';
    logAdd(state.log, 431, 'Surveyed Aurora Deep — Ring Shepherds. The atlas is complete.', 'discovery');
    logAdd(state.log, 402, 'Surveyed Nyx Veil — Frozen Archive. It answered in primes.', 'discovery');
    logAdd(state.log, 355, 'Surveyed Ferrum — Rust Reliquary. Vaults sealed, crew gone.', 'discovery');
    state.camera.x = ship.x;
    state.camera.y = ship.y;
  }
}
