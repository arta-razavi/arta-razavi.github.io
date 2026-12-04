const hero = document.querySelector('.hero');
const panel = document.querySelector('#showcase');
const opener = document.querySelector('.open-viewer');

function expandViewer(event) {
  if (hero.classList.contains('expanded') || !panel.querySelector('canvas')) return;
  const moving = Array.from(hero.querySelectorAll('.kick span, h1, .role, #vp, .project-bar'));
  const before = moving.map(element => element.getBoundingClientRect());
  hero.classList.add('expanded');
  opener.hidden = true;
  if (window.scrollY > 0) window.scrollTo({top: 0, behavior: 'instant'});
  if (event.target === opener) panel.querySelector('canvas').focus({preventScroll: true});
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const after = moving.map(element => element.getBoundingClientRect());
  const timing = {duration: 640, easing: 'cubic-bezier(.22,.7,.18,1)'};
  moving.forEach((element, index) => {
    const from = before[index], to = after[index];
    if (!to.width || !to.height) return;
    const scaleX = from.width / to.width;
    const scaleY = from.height / to.height;
    element.animate([
      {transformOrigin: 'top left', transform: 'translate(' + (from.left-to.left) + 'px,' + (from.top-to.top) + 'px) scale(' + scaleX + ',' + scaleY + ')'},
      {transformOrigin: 'top left', transform: 'none'}
    ], timing);
  });
  hero.querySelector('nav').animate([{opacity: 0}, {opacity: 1}], {duration: 220, delay: 320, fill:'backwards'});
}
panel.addEventListener('click', expandViewer);
