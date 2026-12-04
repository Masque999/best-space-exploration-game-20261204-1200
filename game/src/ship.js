// Astra Surveyor — the survey ship SS Kestrel. Newtonian flight: thrust pushes
// forward, the ship keeps drifting when you let go, and fuel is the price of
// every change of mind. A mouse click sets an autopilot target; the autopilot
// turns and burns toward it, and cuts thrust when it arrives.
import { CONFIG } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: CONFIG.fuel.max,
    hull: CONFIG.hull.max,
    thrusting: false,
    navTarget: null, // {x, y, label} or null
    invulnerableUntil: 0,
    trail: [],
  };
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function updateShip(ship, input, dt, clock) {
  const cfg = CONFIG.ship;
  let thrust = false;
  let steer = 0;
  if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) steer -= 1;
  if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) steer += 1;
  if (input.keys.has('ArrowUp') || input.keys.has('KeyW')) thrust = true;

  // Autopilot: turn toward the nav target and burn while it is far away.
  if (ship.navTarget && !input.keys.has('ArrowUp') && !input.keys.has('KeyW')) {
    const dx = ship.navTarget.x - ship.x;
    const dy = ship.navTarget.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    const diff = angleDiff(want, ship.angle);
    steer = Math.abs(diff) > 0.08 ? Math.sign(diff) : 0;
    const speed = Math.hypot(ship.vx, ship.vy);
    thrust = dist > 90 && Math.abs(diff) < 0.9 && speed < cfg.maxSpeed * 0.85;
    if (dist < 70) ship.navTarget = null;
  }

  ship.angle += steer * cfg.turnRate * dt;
  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * cfg.thrust * dt;
    ship.vy += Math.sin(ship.angle) * cfg.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.ship.thrustFuelPerSecond * dt);
    ship.thrusting = true;
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
  } else {
    ship.thrusting = false;
  }
  // Gentle drag keeps the ship controllable without killing the drift feel.
  const dragFactor = Math.max(0, 1 - cfg.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > cfg.maxSpeed) {
    ship.vx = (ship.vx / speed) * cfg.maxSpeed;
    ship.vy = (ship.vy / speed) * cfg.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The system edge pushes back softly instead of ending the run.
  const m = 60;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CONFIG.worldWidth - m) { ship.x = CONFIG.worldWidth - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CONFIG.worldHeight - m) { ship.y = CONFIG.worldHeight - m; ship.vy = -Math.abs(ship.vy) * 0.5; }
  for (const t of ship.trail) t.life -= dt;
  ship.trail = ship.trail.filter((t) => t.life > 0);
  return ship;
}

export function shipCanAct(ship, clock) {
  return clock >= ship.invulnerableUntil;
}
