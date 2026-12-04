// Astra Surveyor — keyboard and mouse input. Keys drive the ship directly;
// the mouse sets a nav target (click empty space or a planet) and the wheel
// zooms the camera. Every key is read by code, so the game needs no buttons.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    wheelDelta: 0,
    onKey: null, // called with (code) for single-press actions
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(e.code);
      if (input.onKey) input.onKey(e.code);
    }
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.clickX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.clickY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.clicked = true;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheelDelta += e.deltaY;
  }, { passive: false });
  window.addEventListener('blur', () => input.keys.clear());
  return input;
}

export function consumeClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}

export function consumeWheel(input) {
  const d = input.wheelDelta;
  input.wheelDelta = 0;
  return d;
}
