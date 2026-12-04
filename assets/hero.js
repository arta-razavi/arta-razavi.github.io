const hero = document.querySelector('.hero');
const panel = document.querySelector('#showcase');
const opener = document.querySelector('.open-viewer');

function expandViewer(event) {
  if (hero.classList.contains('expanded') || !panel.querySelector('canvas')) return;
  const moving = Array.from(hero.querySelectorAll('.kick span, h1, .role, #vp'));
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
    const isWindow = element.id === 'vp';
    // Scale the rendered scene uniformly. Reveal the extra width or height
    // with a rounded clip, so circles stay circular throughout expansion.
    const scale = isWindow ? Math.max(from.width/to.width, from.height/to.height)
                           : from.height/to.height;
    const dx = from.left - to.left + (from.width - to.width*scale)/2;
    const dy = from.top - to.top + (from.height - to.height*scale)/2;
    const first = {transformOrigin:'top left', transform:`translate(${isWindow ? dx : from.left-to.left}px,${dy}px) scale(${scale})`};
    const last = {transformOrigin:'top left', transform:'none'};
    if (isWindow) {
      const insetX = Math.max(0,(to.width-from.width/scale)/2);
      const insetY = Math.max(0,(to.height-from.height/scale)/2);
      first.clipPath = `inset(${insetY}px ${insetX}px round ${20/scale}px)`;
      last.clipPath = 'inset(0px 0px round 20px)';
    }
    element.animate([first, last], timing);
  });
}
panel.addEventListener('click', expandViewer);
