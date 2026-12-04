const hero = document.querySelector('.hero');
const panel = document.querySelector('#showcase');
const opener = document.querySelector('.open-viewer');

function holdIntroduction() {
  const intro = hero.querySelector('.identity');
  const bounds = intro.getBoundingClientRect();
  const copy = intro.cloneNode(true);
  copy.classList.add('intro-copy');
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  Object.assign(copy.style, {
    left: bounds.left + 'px', top: bounds.top + 'px', width: bounds.width + 'px'
  });
  document.body.append(copy);
  return copy;
}

function expandViewer(event) {
  const canvas = panel.querySelector('canvas');
  if (hero.classList.contains('expanded') || !canvas) return;

  const viewport = panel.querySelector('#vp');
  const from = viewport.getBoundingClientRect();
  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const intro = animate ? holdIntroduction() : null;
  hero.classList.add('expanded');
  opener.hidden = true;
  if (window.scrollY > 0) window.scrollTo({top: 0, behavior: 'instant'});
  if (event.target === opener) canvas.focus({preventScroll: true});
  if (!animate) return;

  const to = viewport.getBoundingClientRect();
  const scale = Math.max(from.width / to.width, from.height / to.height);
  const dx = from.left - to.left + (from.width - to.width * scale) / 2;
  const dy = from.top - to.top + (from.height - to.height * scale) / 2;
  const insetX = Math.max(0, (to.width - from.width / scale) / 2);
  const insetY = Math.max(0, (to.height - from.height / scale) / 2);
  const expansion = viewport.animate([
    {transformOrigin:'top left', transform:`translate(${dx}px,${dy}px) scale(${scale})`,
     clipPath:`inset(${insetY}px ${insetX}px round ${20 / scale}px)`},
    {transformOrigin:'top left', transform:'none', clipPath:'inset(0px 0px round 20px)'}
  ], {duration:640, easing:'cubic-bezier(.22,.7,.18,1)'});
  expansion.finished.then(() => intro.remove(), () => intro.remove());
}
panel.addEventListener('click', expandViewer);
