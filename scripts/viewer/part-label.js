// The diagonal meets the horizontal leader at 45°. A tangent circular arc
// rounds the bend with the same CSS radius as the viewer and label.
export function createPartLabel(viewport, onMove) {
  const label = document.createElement('span');
  label.className = 'part-label';
  const ns = 'http://www.w3.org/2000/svg';
  const leader = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  leader.classList.add('part-leader');
  leader.setAttribute('aria-hidden', 'true');
  leader.append(path);
  viewport.append(leader, label);
  let pointer;
  function hide() {
    label.hidden = true;
    path.removeAttribute('d');
  }
  function clear() { pointer = null; hide(); }
  clear();
  viewport.addEventListener('mousemove', event => {
    if (event.sourceCapabilities?.firesTouchEvents || event.buttons || !event.target.matches('canvas, .open-viewer')) return clear();
    pointer = [event.clientX, event.clientY];
    onMove();
  });
  for (const event of ['pointerleave','pointerdown','pointercancel']) viewport.addEventListener(event, clear);
  function point() {
    if (!pointer) return null;
    const r = viewport.getBoundingClientRect();
    return [((pointer[0]-r.left)/r.width)*viewport.offsetWidth-viewport.clientLeft,
      ((pointer[1]-r.top)/r.height)*viewport.offsetHeight-viewport.clientTop];
  }
  function show(name, [x,y]) {
    if (!name) return hide();
    label.textContent = name;
    label.hidden = false;
    const w = viewport.clientWidth, h = viewport.clientHeight;
    const lw = label.offsetWidth, lh = label.offsetHeight;
    const sx = x < w/2 ? 1 : -1, sy = y < h/2 ? 1 : -1;
    const gap = Math.min(98, Math.max(0, (sx>0 ? w-x : x)-lw-8));
    const diagonal = Math.min(32, gap/2);
    const radius = parseFloat(getComputedStyle(label).borderTopLeftRadius);
    const trim = Math.min(radius*Math.tan(Math.PI/8),diagonal);
    const bendX = x+sx*diagonal, endY = y+sy*diagonal, endX = x+sx*gap;
    const sweep = sx*sy < 0 ? 1 : 0;
    path.setAttribute('d', `M ${x} ${y} L ${bendX-sx*trim/Math.SQRT2} ${endY-sy*trim/Math.SQRT2} A ${radius} ${radius} 0 0 ${sweep} ${bendX+sx*trim} ${endY} H ${endX}`);
    label.style.left = Math.max(4,Math.min(w-lw-4,endX-(sx<0 ? lw : 0)))+'px';
    label.style.top = Math.max(4,Math.min(h-lh-4,endY-lh/2))+'px';
  }
  return {point, show, clear};
}
