// Astra Surveyor — every pixel the game draws: the parallax starfield and
// nebulae, the glowing star, orbit rings, textured planets, the Lantern Gate
// station, drifting asteroids, the SS Kestrel with its thrust flame, and the
// whole interface: top resource bar, objectives, discovery log, scan meter,
// prompts, flare warnings, title screen and end screens. All canvas, no DOM,
// so a screenshot always shows the full game.
import { CONFIG } from './config.js';
import { formatClock, logLatest } from './log.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlanet(ctx, p, time) {
  // Body: radial gradient from the lit side.
  const g = ctx.createRadialGradient(
    p.x - p.radius * 0.35, p.y - p.radius * 0.35, p.radius * 0.1,
    p.x, p.y, p.radius,
  );
  g.addColorStop(0, p.colors[2]);
  g.addColorStop(0.55, p.colors[0]);
  g.addColorStop(1, p.colors[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks: a few deterministic darker patches, so each world reads
  // as a place rather than a flat disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 5; i++) {
    const a = p.seedOffset + i * 1.7;
    const px = p.x + Math.cos(a) * p.radius * 0.55;
    const py = p.y + Math.sin(a) * p.radius * 0.45;
    ctx.beginPath();
    ctx.arc(px, py, p.radius * (0.14 + (i % 3) * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  // Bands for the gas giant, rings for the ringed world.
  if (p.kind === 'gas giant') {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(p.x - p.radius, p.y + i * p.radius * 0.28, p.radius * 2, p.radius * 0.1);
    }
  }
  if (p.name === 'Aurora Deep') {
    ctx.strokeStyle = 'rgba(201,184,255,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.radius * 1.7, p.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Night side shading.
  const shade = ctx.createRadialGradient(
    p.x + p.radius * 0.5, p.y + p.radius * 0.5, p.radius * 0.2,
    p.x, p.y, p.radius * 1.05,
  );
  shade.addColorStop(0, 'rgba(0,0,10,0.45)');
  shade.addColorStop(0.7, 'rgba(0,0,10,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(p.x - p.radius, p.y - p.radius, p.radius * 2, p.radius * 2);
  ctx.restore();
  // Surveyed marker: a green ring and a check.
  if (p.surveyed) {
    ctx.strokeStyle = '#7dff9a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Label: name above the planet, survey site below it, and a surveyed mark
  // under the site — three separate lines, never on top of each other.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText(p.name, p.x, p.y - p.radius - 14);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(p.site, p.x, p.y + p.radius + 20);
  if (p.surveyed) {
    ctx.fillStyle = '#7dff9a';
    ctx.fillText('SURVEYED ✓', p.x, p.y + p.radius + 37);
  }
}

function drawShip(ctx, ship, time) {
  // Engine trail.
  for (const t of ship.trail) {
    ctx.globalAlpha = Math.max(0, t.life) * 0.9;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Flame while thrusting.
  if (ship.thrusting) {
    const flicker = 14 + Math.sin(time * 40) * 5;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flicker, 0);
    fg.addColorStop(0, '#ffe08a');
    fg.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flicker, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept dart silhouette in station white with a teal stripe.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2fd4c4';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(2, -4);
  ctx.lineTo(2, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0b1020';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state) {
  const W = CONFIG.canvasWidth;
  // Top bar.
  ctx.fillStyle = 'rgba(5,10,24,0.78)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = '#2fd4c4';
  ctx.fillRect(0, 46, W, 2);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText('ASTRA SURVEYOR', 14, 29);
  const items = [
    ['FUEL', `${Math.ceil(state.ship.fuel)} / ${CONFIG.fuel.max}`, state.ship.fuel < 20 ? '#ff6b5e' : '#ffd166'],
    ['HULL', `${Math.ceil(state.ship.hull)} / ${CONFIG.hull.max}`, state.ship.hull < 30 ? '#ff6b5e' : '#7dff9a'],
    ['ORE', `${state.ore} t`, '#ffb347'],
    ['DATA', `${state.data}`, '#7fd4ff'],
    ['CREDITS', `${state.credits} cr`, '#e8c96a'],
    ['TIME', formatClock(state.timeLeft), state.timeLeft < 60 ? '#ff6b5e' : '#e8f0ff'],
  ];
  let x = 210;
  for (const [label, value, color] of items) {
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(label, x, 18);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(value, x, 37);
    x += label === 'TIME' ? 110 : 128;
  }
  // Fuel bar under the top bar.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(210, 40, 180, 4);
  ctx.fillStyle = state.ship.fuel < 20 ? '#ff6b5e' : '#ffd166';
  ctx.fillRect(210, 40, 180 * (state.ship.fuel / CONFIG.fuel.max), 4);

  // Objectives, top left.
  const surveyed = state.world.planets.filter((p) => p.surveyed).length;
  ctx.fillStyle = 'rgba(5,10,24,0.72)';
  roundRect(ctx, 12, 60, 250, 30 + state.world.planets.length * 20, 8);
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0ff';
  ctx.textAlign = 'left';
  ctx.fillText(`CHART THE SYSTEM  ${surveyed}/6`, 24, 82);
  ctx.font = '12px system-ui, sans-serif';
  state.world.planets.forEach((p, i) => {
    const y = 104 + i * 20;
    ctx.fillStyle = p.surveyed ? '#7dff9a' : '#9fb4d8';
    ctx.fillText(`${p.surveyed ? '✓' : '○'}  ${p.name} — ${p.site}`, 24, y);
  });

  // Discovery log, right side. Entries wrap to as many lines as they need
  // and the panel only shows what fits, so no entry ever overlaps the next.
  const logW = 300;
  const logX = W - logW - 12;
  const logH = 216;
  ctx.fillStyle = 'rgba(5,10,24,0.72)';
  roundRect(ctx, logX, 60, logW, logH, 8);
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText('DISCOVERY LOG', logX + 12, 82);
  ctx.font = '12px system-ui, sans-serif';
  const entries = logLatest(state.log, 6);
  let ly = 102;
  for (const e of entries) {
    if (ly + 26 > 60 + logH - 8) break;
    ctx.fillStyle = e.kind === 'discovery' ? '#7dff9a' : e.kind === 'warn' ? '#ff9a5e' : '#9fb4d8';
    ctx.fillText(formatClock(e.time), logX + 12, ly);
    ctx.fillStyle = '#dbe7ff';
    const lines = wrapLines(ctx, e.text, logW - 88);
    lines.forEach((line, i) => ctx.fillText(line, logX + 76, ly + i * 13));
    ly += Math.max(1, lines.length) * 13 + 9;
  }
  if (entries.length === 0) {
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('No discoveries yet. Fly to a planet', logX + 12, 104);
    ctx.fillText('and hold E to survey it.', logX + 12, 120);
  }

  // Bottom hint bar.
  ctx.fillStyle = 'rgba(5,10,24,0.72)';
  ctx.fillRect(0, CONFIG.canvasHeight - 30, W, 30);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / Arrows — thrust & steer   •   Click — set nav target   •   E — survey (hold)   •   F — dock at Lantern Gate   •   Wheel — zoom   •   M — mute', W / 2, CONFIG.canvasHeight - 11);
  ctx.textAlign = 'left';
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  lines.push(line);
  return lines;
}

function drawScanPrompt(ctx, state) {
  const target = state.scanTarget;
  if (!target) return;
  const W = CONFIG.canvasWidth;
  const cx = W / 2;
  const y = 110;
  ctx.fillStyle = 'rgba(5,10,24,0.8)';
  roundRect(ctx, cx - 210, y - 24, 420, 64, 8);
  ctx.fill();
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0ff';
  ctx.textAlign = 'center';
  ctx.fillText(`IN RANGE: ${target.planet.name} — ${target.planet.site}`, cx, y);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('Hold E to survey', cx, y + 20);
  if (state.scan) {
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(cx - 150, y + 30, 300, 8);
    ctx.fillStyle = '#7dff9a';
    ctx.fillRect(cx - 150, y + 30, 300 * state.scan.progress, 8);
  }
  ctx.textAlign = 'left';
}

function drawBanner(ctx, text, color) {
  const W = CONFIG.canvasWidth;
  ctx.font = 'bold 18px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 40;
  ctx.fillStyle = 'rgba(5,10,24,0.85)';
  roundRect(ctx, (W - w) / 2, 170, w, 40, 8);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, 196);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3,6,16,0.68)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('ASTRA SURVEYOR', CONFIG.canvasWidth / 2, 220);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#2fd4c4';
  ctx.fillText('Chart the Vela Reach system before the clock runs out', CONFIG.canvasWidth / 2, 260);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c9d8f2';
  const lines = [
    'Six worlds. One ship. Eight minutes.',
    'Survey every planet, sell the ore at Lantern Gate,',
    'scoop free fuel at Thistledown — and mind the flares.',
    '',
    'WASD / Arrows — fly      Click — set nav target',
    'Hold E — survey a planet      F — dock & refuel',
    '',
    'Press ENTER to launch',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CONFIG.canvasWidth / 2, 310 + i * 26));
  ctx.textAlign = 'left';
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(3,6,16,0.84)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.textAlign = 'center';
  const complete = state.screen === 'complete';
  ctx.fillStyle = complete ? '#7dff9a' : '#ff9a5e';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(complete ? 'SYSTEM CHARTED' : 'MISSION OVER', CONFIG.canvasWidth / 2, 200);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(state.endReason, CONFIG.canvasWidth / 2, 244);
  const surveyed = state.world.planets.filter((p) => p.surveyed).length;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c9d8f2';
  const stats = [
    `Planets surveyed: ${surveyed} / 6`,
    `Data recovered: ${state.data}    Ore hauled: ${state.ore} t    Credits: ${state.credits}`,
    `Final score: ${state.score}`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, CONFIG.canvasWidth / 2, 292 + i * 30));
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#2fd4c4';
  ctx.fillText('Press R to fly again', CONFIG.canvasWidth / 2, 420);
  ctx.textAlign = 'left';
}

export function render(ctx, state, time) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  const cam = state.camera;
  // Deep space background.
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);
  // Nebula washes, screen-space so they always frame the view.
  const neb = ctx.createRadialGradient(W * 0.2, H * 0.25, 40, W * 0.2, H * 0.25, 420);
  neb.addColorStop(0, 'rgba(64,40,120,0.35)');
  neb.addColorStop(1, 'rgba(64,40,120,0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, W, H);
  const neb2 = ctx.createRadialGradient(W * 0.85, H * 0.8, 30, W * 0.85, H * 0.8, 380);
  neb2.addColorStop(0, 'rgba(20,90,110,0.3)');
  neb2.addColorStop(1, 'rgba(20,90,110,0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  // Camera transform: zoom about the screen centre on the ship.
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  // Parallax stars.
  for (const s of state.world.stars) {
    const sx = s.x - cam.x * (1 - s.depth) * 0.12;
    const sy = s.y - cam.y * (1 - s.depth) * 0.12;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.5 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfe9ff';
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;
  // The star Vela Prime, with its glow.
  const star = state.world;
  const glow = ctx.createRadialGradient(star.cx, star.cy, 10, star.cx, star.cy, 320);
  glow.addColorStop(0, 'rgba(255,214,120,0.85)');
  glow.addColorStop(0.25, 'rgba(255,160,60,0.35)');
  glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.cx, star.cy, 320, 0, Math.PI * 2);
  ctx.fill();
  const sg = ctx.createRadialGradient(star.cx - 30, star.cy - 30, 10, star.cx, star.cy, CONFIG.star.radius);
  sg.addColorStop(0, '#fff3c4');
  sg.addColorStop(1, '#ff9a2f');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(star.cx, star.cy, CONFIG.star.radius, 0, Math.PI * 2);
  ctx.fill();
  // Orbit rings.
  ctx.strokeStyle = 'rgba(159,180,216,0.25)';
  ctx.lineWidth = 1 / cam.zoom;
  for (const p of state.world.planets) {
    ctx.beginPath();
    ctx.arc(star.cx, star.cy, p.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Lantern Gate station.
  const st = state.world.station;
  ctx.strokeStyle = '#2fd4c4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(st.x, st.y, st.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0b1020';
  ctx.beginPath();
  ctx.arc(st.x, st.y, st.radius - 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2fd4c4';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANTERN GATE', st.x, st.y - st.radius - 10);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('dock: F to refuel & repair', st.x, st.y + st.radius + 18);
  ctx.textAlign = 'left';
  // Asteroids.
  for (const a of state.world.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.fillStyle = a.shade;
    ctx.beginPath();
    ctx.moveTo(-a.radius, -a.radius * 0.4);
    ctx.lineTo(-a.radius * 0.3, -a.radius);
    ctx.lineTo(a.radius * 0.8, -a.radius * 0.5);
    ctx.lineTo(a.radius, a.radius * 0.4);
    ctx.lineTo(a.radius * 0.2, a.radius);
    ctx.lineTo(-a.radius * 0.7, a.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Planets.
  for (const p of state.world.planets) drawPlanet(ctx, p, time);
  // Nav target marker.
  if (state.ship.navTarget) {
    const t = state.ship.navTarget;
    ctx.strokeStyle = '#2fd4c4';
    ctx.lineWidth = 2 / cam.zoom;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(t.x - 26, t.y);
    ctx.lineTo(t.x - 12, t.y);
    ctx.moveTo(t.x + 12, t.y);
    ctx.lineTo(t.x + 26, t.y);
    ctx.moveTo(t.x, t.y - 26);
    ctx.lineTo(t.x, t.y - 12);
    ctx.moveTo(t.x, t.y + 12);
    ctx.lineTo(t.x, t.y + 26);
    ctx.stroke();
  }
  drawShip(ctx, state.ship, time);
  ctx.restore();

  // Interface on top of the world.
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawHud(ctx, state);
  drawScanPrompt(ctx, state);
  if (state.flare && state.flare.warn) drawBanner(ctx, '⚠ SOLAR FLARE INCOMING — shelter near Lantern Gate!', '#ff9a5e');
  else if (state.flare && state.flare.active) drawBanner(ctx, '☀ SOLAR FLARE — hull taking damage!', '#ff6b5e');
  if (state.docking) drawBanner(ctx, 'DOCKED — F refuels, R repairs (credits)', '#7dff9a');
  if (state.screen === 'over' || state.screen === 'complete') drawEnd(ctx, state);
}
