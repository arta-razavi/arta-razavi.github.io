import { createPartLabel, partName } from "./viewer/part-label.js";
import { projects, showcaseTiming } from './projects.js';
import { readModel } from './viewer/mesh.js';
import { createRenderer } from './viewer/renderer.js';
import { bindCameraControls } from './viewer/camera.js';

const viewport = document.querySelector('#vp');
const panel = document.querySelector('#showcase');
const explode = document.querySelector('#exp');
const info = document.querySelector('#info');

async function drawingBoard(project) {
  const board = document.createElement('div');
  board.className = 'drawing-board';
  await Promise.all(project.drawings.map(async sheet => {
    const link = document.createElement('a');
    link.href = new URL('../assets/'+sheet.file, import.meta.url);
    link.target = '_blank';
    link.rel = 'noopener';
    const image = new Image();
    image.alt = sheet.title;
    image.src = link.href;
    link.append(image);
    board.append(link);
    await image.decode();
  }));
  return board;
}

async function start() {
  const canvas = document.createElement('canvas');
  const [models, boards] = await Promise.all([
    Promise.all(projects.map(project => project.model ? readModel(project.model) : null)),
    Promise.all(projects.map(project => project.drawings ? drawingBoard(project) : null)),
  ]);
  const renderer = await createRenderer(canvas, models);
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', projects[0].title);
  const track = viewport.querySelector('.project-track');
  const slide = track.querySelector('.project-slide');
  const title = slide.querySelector('.project-title');
  title.textContent = projects[0].title;
  slide.append(canvas);
  if (boards[0]) {
    slide.append(boards[0]);
    canvas.hidden = true;
    explode.disabled = true;
  }
  let index = 0;
  let advanceQueued = false;
  let transitioning = false;
  let autoPhase = 'reset';
  let due = 0;
  let idleUntil = 0;
  const camera = { ...(projects[0].camera || projects.find(project => project.camera).camera) };
  camera.maxDistance = Math.max(435, camera.distance*2);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dark = matchMedia('(prefers-color-scheme: dark)');
  let expanded = false;
  let amount = 0;
  let phase = 0;
  let indexerSeconds = 0;
  let frame = 0;
  let visible = true;
  let lastTime = 0;
  let dirty = true;
  let lastPick = 0;
  const label = createPartLabel(viewport, () => {
    lastPick = 0;
    invalidate();
  });

  function invalidate() {
    dirty = true;
    redraw();
  }

  function redraw() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (renderer.software && lastTime && now - lastTime < 50) {
      redraw();
      return;
    }
    const paused = label.active();
    const elapsed = lastTime ? Math.min((now - lastTime) / 1000, .05) : 0;
    if (paused && due && lastTime) due += now - lastTime;
    const dt = paused ? 0 : elapsed;
    lastTime = now;
    if (!paused && !info.open && !transitioning && now >= idleUntil && !reduced) {
      if (boards[index]) {
        due ||= now + showcaseTiming.assembledMs + showcaseTiming.explodedMs + showcaseTiming.reassembledMs;
        if (now >= due) { advanceProject(); return; }
      } else if (autoPhase === 'reset') {
        setExpanded(false);
        autoPhase = 'assembled';
        due = 0;
      } else if (autoPhase === 'assembled' && amount === 0) {
        due ||= now + showcaseTiming.assembledMs;
        if (now >= due) {
          setExpanded(true);
          autoPhase = 'exploded';
          due = 0;
        }
      } else if (autoPhase === 'exploded' && amount === 1) {
        due ||= now + showcaseTiming.explodedMs;
        if (now >= due) {
          setExpanded(false);
          autoPhase = 'reassembled';
          due = 0;
        }
      } else if (autoPhase === 'reassembled' && amount === 0) {
        due ||= now + showcaseTiming.reassembledMs;
        if (now >= due) {
          advanceProject();
          return;
        }
      }
    }
    const rotating = !reduced && ["gearbox","quadcopter"].includes(projects[index].assembly) && !transitioning && !paused;
    if (rotating) phase += 2.1 * dt;
    const indexing = !reduced && projects[index].assembly === 'indexer' && !transitioning && !paused;
    if (indexing) indexerSeconds += dt;
    const target = Number(expanded);
    const moving = !paused && amount !== target;
    // Approach each stage with the gearbox response, including on reversal.
    const { motionStages = [], stageRate = 6 } = projects[index];
    const stop = expanded
      ? motionStages.find(point => point > amount)
      : motionStages.findLast(point => point < amount);
    const goal = stop ?? target;
    amount = paused ? amount : reduced ? target : Math.abs(goal - amount) < .001 ? goal
      : amount + (goal - amount) * Math.min(1, dt * stageRate);
    if (dirty || rotating || indexing || moving) {
      renderModel();
      dirty = false;
    }
    if (!panel.classList.contains('ready')) panel.classList.add('ready');
    if (!reduced || target !== amount) redraw();
  }

  function renderModel() {
    if (boards[index]) return;
    const time = projects[index].assembly === 'indexer' ? indexerSeconds : phase;
    const project = projects[index], parts = models[index].parts;
    renderer.render(project, parts, camera, amount, time, dark.matches);
    const point = !transitioning && label.point();
    if (point && (reduced || performance.now()-lastPick > 48)) {
      lastPick = performance.now();
      const pixel = point.map((value,i) => Math.floor(value * (i ? canvas.height/viewport.clientHeight : canvas.width/viewport.clientWidth)));
      const id = renderer.render(project, parts, camera, amount, time, dark.matches, pixel);
      const name = parts[id-1]?.name;
      label.show(partName(project.assembly, name), point);
    }
  }

  function setExpanded(value) {
    expanded = value;
    explode.textContent = value ? 'Assemble' : 'Explode';
    explode.setAttribute('aria-pressed', String(value));
    redraw();
  }

  function interaction() {
    idleUntil = performance.now() + showcaseTiming.resumeAfterInteractionMs;
    autoPhase = 'reset';
    due = 0;
    redraw();
  }

  async function advanceProject() {
    if (transitioning) {
      advanceQueued = true;
      return;
    }
    transitioning = true;
    label.clear();
    let outgoing;
    if (!reduced) {
      outgoing = slide.cloneNode(false);
      outgoing.setAttribute('aria-hidden', 'true');
      let snapshot;
      if (boards[index]) {
        snapshot = boards[index].cloneNode(true);
        snapshot.inert = true;
      } else {
        snapshot = document.createElement('canvas');
        snapshot.width = canvas.width;
        snapshot.height = canvas.height;
        // WebGL may discard its back buffer after compositing. Copy a fresh frame.
        renderModel();
        snapshot.getContext('2d').drawImage(canvas, 0, 0);
      }
      outgoing.append(title.cloneNode(true), snapshot);
      track.prepend(outgoing);
      slide.style.transform = 'translateX(100%)';
    }
    boards[index]?.remove();
    index = (index + 1) % models.length;
    canvas.hidden = Boolean(boards[index]);
    if (boards[index]) slide.append(boards[index]);
    explode.disabled = Boolean(boards[index]);
    indexerSeconds = 0;
    if (projects[index].camera) {
      Object.assign(camera, projects[index].camera);
      camera.maxDistance = Math.max(435, camera.distance*2);
    }
    amount = 0;
    setExpanded(false);
    title.textContent = projects[index].title;
    canvas.setAttribute('aria-label', projects[index].title);
    renderModel();
    if (outgoing) {
      const belt = track.animate([{
        transform: 'translateX(0)'
      }, {
        transform: 'translateX(-100%)'
      }], {
        duration: showcaseTiming.slideMs,
        easing: 'ease-in-out',
        fill: 'forwards'
      });
      await belt.finished.catch(() => {});
      outgoing.remove();
      slide.style.transform = '';
      belt.cancel();
    }
    transitioning = false;
    autoPhase = 'reset';
    due = 0;
    redraw();
    if (advanceQueued) {
      advanceQueued = false;
      advanceProject();
    }
  }

  for (const event of ['pointerdown', 'keydown', 'wheel', 'click']) {
    panel.addEventListener(event, interaction, { passive: true });
  }
  panel.addEventListener('pointermove', e => {
    if (e.buttons) interaction();
  });
  document.querySelector('#next').onclick = () => advanceProject();
  explode.onclick = () => setExpanded(!expanded);
  document.querySelector('#more').onclick = () => {
    info.querySelector('h2').textContent = projects[index].title;
    info.querySelector('p').textContent = projects[index].description;
    info.showModal();
  };
  document.querySelector('#close-info').onclick = () => info.close();
  info.addEventListener('close', interaction);
  bindCameraControls(canvas, camera, invalidate);

  function resize() {
    const ratio = renderer.software ? Math.min(devicePixelRatio, 540 / viewport.clientWidth) : Math.min(devicePixelRatio, 2);
    const width = Math.max(1, Math.round(viewport.clientWidth * ratio));
    const height = Math.max(1, Math.round(viewport.clientHeight * ratio));
    if (width === canvas.width && height === canvas.height) return;
    renderer.resize(width, height);
    // Resizing clears the canvas, including while the entrance animation is paused.
    renderModel();
    dirty = false;
    redraw();
  }
  // Render once after both meshes are prepared. The entrance transform places
  // the viewport offscreen, so intersection callbacks cannot start this frame.
  resize();
  cancelAnimationFrame(frame);
  frame = 0;
  draw(performance.now());
  new ResizeObserver(resize).observe(viewport);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    lastTime = 0;
    redraw();
  }).observe(viewport);
  document.addEventListener('visibilitychange', () => {
    lastTime = 0;
    redraw();
  });
  dark.addEventListener('change', invalidate);
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    visible = false;
    canvas.hidden = true;
    panel.textContent = '3D view interrupted. Reload to try again.';
  });
}

start().catch(error => {
  console.warn(error);
  panel.textContent = 'The project viewer could not load. Refresh to try again.';
  panel.classList.add('ready');
});
