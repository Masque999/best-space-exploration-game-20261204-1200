// Astra Surveyor — tuning constants. One place for every number that shapes
// how the game feels: thrust, fuel, scan time, the mission clock.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  worldWidth: 3600,
  worldHeight: 2400,
  // The mission clock: 8 minutes of Sol time. A route is a decision because
  // the clock never stops.
  missionSeconds: 480,
  star: { x: 1800, y: 1200, radius: 150 },
  ship: {
    radius: 14,
    thrust: 300,
    turnRate: 3.6,
    maxSpeed: 340,
    drag: 0.25,
    thrustFuelPerSecond: 2.4,
  },
  fuel: { max: 100, scanCost: 4, scoopPerSecond: 7, dockRefuelPerSecond: 25 },
  hull: { max: 100, asteroidHit: 9, flarePerSecond: 3 },
  credits: { start: 40, fuelPricePerUnit: 1, repairPricePerUnit: 2, orePrice: 6 },
  scan: { range: 190, seconds: 2.5 },
  dock: { range: 150 },
  camera: { zoomMin: 0.55, zoomMax: 1.4, zoomStart: 0.8 },
  asteroids: 26,
  // A solar flare rolls in on this schedule (seconds into the mission).
  flareAt: [90, 210, 330],
  flareDuration: 12,
};
