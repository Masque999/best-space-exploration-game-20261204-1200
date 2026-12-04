// Astra Surveyor — tiny synthesized sound effects with the Web Audio API.
// No audio files: every blip is an oscillator, so the game stays offline and
// self-contained. M toggles mute.
export function createAudio() {
  return { ctx: null, muted: false, thrustNodes: null };
}

function ensureCtx(audio) {
  if (!audio.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
  }
  if (audio.ctx.state === 'suspended') void audio.ctx.resume();
  return audio.ctx;
}

function blip(audio, freq, duration, type = 'sine', gain = 0.12, slideTo = null) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  amp.gain.setValueAtTime(gain, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playScanPing(audio) {
  blip(audio, 880, 0.35, 'sine', 0.1, 1760);
}

export function playDiscovery(audio) {
  blip(audio, 523, 0.18, 'triangle', 0.14);
  setTimeout(() => blip(audio, 659, 0.18, 'triangle', 0.14), 110);
  setTimeout(() => blip(audio, 784, 0.4, 'triangle', 0.16), 220);
}

export function playThud(audio) {
  blip(audio, 140, 0.25, 'square', 0.12, 60);
}

export function playCoin(audio) {
  blip(audio, 1200, 0.12, 'sine', 0.1, 1500);
}

export function playAlarm(audio) {
  blip(audio, 440, 0.3, 'sawtooth', 0.08, 220);
}

export function setThrustSound(audio, on) {
  if (audio.muted) on = false;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (on && !audio.thrustNodes) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    amp.gain.value = 0.03;
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    audio.thrustNodes = { osc, amp };
  } else if (!on && audio.thrustNodes) {
    try { audio.thrustNodes.osc.stop(); } catch { /* already stopped */ }
    audio.thrustNodes = null;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.muted) setThrustSound(audio, false);
  return audio.muted;
}
