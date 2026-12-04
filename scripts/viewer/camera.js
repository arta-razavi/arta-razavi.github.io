export function bindCameraControls(canvas, camera, redraw) {

  function move(dx, dy) {
    camera.yaw -= dx * .009;
    camera.pitch = Math.max(-1.54, Math.min(1.54, camera.pitch + dy * .009));
    redraw();
  }

  function zoom(factor) {
    camera.distance = Math.max(75, Math.min(camera.maxDistance || 435, camera.distance * factor));
    redraw();
  }
  const pointers = new Map();

  function span() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY
    });
  };
  canvas.onpointermove = e => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const before = pointers.size === 2 ? span() : 0;
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY
    });
    if (pointers.size === 1) {
      move(e.clientX - old.x, e.clientY - old.y);
    } else if (before && span() > 0) {
      zoom(before / span());
    }
  };
  canvas.onlostpointercapture = e => pointers.delete(e.pointerId);
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(Math.exp(Math.max(-1, Math.min(1, e.deltaY * .001))));
  }, {
    passive: false
  });
  canvas.onkeydown = e => {
    const action = {
      ArrowLeft: () => move(-6, 0),
      ArrowRight: () => move(6, 0),
      ArrowUp: () => move(0, 6),
      ArrowDown: () => move(0, -6),
      '+': () => zoom(.9),
      '=': () => zoom(.9),
      '-': () => zoom(1.1)
    }[e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  };
}
