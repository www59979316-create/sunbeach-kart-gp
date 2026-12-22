// Sunbeach Kart GP — keyboard + mouse input, mapped to a plain input object
// the simulation consumes: { gas, brake, steer (-1..1), drift }.

export function createInput(canvas, onStart) {
  const keys = new Set();
  const input = { gas: false, brake: false, steer: 0, drift: false, useItem: false };

  function refresh() {
    input.gas = keys.has('ArrowUp') || keys.has('KeyW');
    input.brake = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    input.steer = (right ? 1 : 0) - (left ? 1 : 0);
    input.drift = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Space') input.useItem = true;
    if (e.code === 'Enter') onStart();
    keys.add(e.code); refresh();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); refresh(); });
  canvas.addEventListener('pointerdown', () => onStart());
  return {
    input,
    consumeUseItem() { const v = input.useItem; input.useItem = false; return v; },
  };
}
