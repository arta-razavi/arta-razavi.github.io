import { quadcopterOffset } from './quadcopter.js';

// Rigid transforms are column-major, in the Part Studio coordinate system (mm).
// The same poses drive WebGL, the software renderer, and the clearance checks.
export const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function translate(x, y, z) {
  return [...identity.slice(0, 12), x, y, z, 1];
}

function rotateY(angle, x = 0, z = 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c,0,-s,0, 0,1,0,0, s,0,c,0, x-c*x-s*z,0,z+s*x-c*z,1];
}

function compose(parent, child) {
  const result = new Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      result[4*col+row] = parent[row]*child[4*col] + parent[4+row]*child[4*col+1]
        + parent[8+row]*child[4*col+2] + parent[12+row]*child[4*col+3];
    }
  }
  return result;
}

function progress(amount, start, end) {
  return Math.max(0, Math.min(1, (amount-start)/(end-start)));
}

function stage(amount, start, end) {
  const t = progress(amount, start, end);
  return t*t*(3-2*t);
}

// Tip travel sampled from the CAD cam profile over one 15-degree pitch.
// The fixed spring root has zero displacement; the free contact pad takes
// the full displacement. Both renderers use the same smooth weight.
const compression = [0.12825, 0.17489, 0.22226, 0.26904, 0.31523, 0.36085, 0.40591, 0.45041, 0.49434, 0.53772, 0.58054, 0.62281, 0.66454, 0.70573, 0.74638, 0.78649, 0.82608, 0.86516, 0.90372, 0.94177, 0.9793, 1.01632, 1.05284, 1.08885, 1.12437, 1.15939, 1.19392, 1.22797, 1.25969, 1.28406, 1.30119, 1.31159, 1.31474, 1.31159, 1.30141, 1.28406, 1.2597, 1.22797, 1.19392, 1.15939, 1.12437, 1.08885, 1.05284, 1.01632, 0.9793, 0.94177, 0.90373, 0.86516, 0.82608, 0.78649, 0.74638, 0.70573, 0.66454, 0.62281, 0.58054, 0.53772, 0.49434, 0.45041, 0.40591, 0.36085, 0.31523, 0.26904, 0.22226, 0.17489, 0.12825];
const indexPitch = Math.PI/12;
function indexer(id, amount, seconds) {
  const cycle = seconds/1.35;
  const fraction = stage(cycle % 1, 0.32, 0.94);
  const angle = (Math.floor(cycle)+fraction)*indexPitch;
  const sample = fraction*(compression.length-1);
  const i = Math.min(Math.floor(sample),compression.length-2);
  const bend = (compression[i]+(sample-i)*(compression[i+1]-compression[i]))*(1-stage(amount,0.31,0.52));
  if (id === 1) return {matrix: translate(0, 23*amount, 0)};
  const seating = id === 2 ? 46.96 : 97.536;
  const travel = id === 2 ? -2*amount : -26*amount;
  return {matrix: compose(translate(0, seating+travel, 0), rotateY(angle)), bend: id===2 ? bend : 0};
}

function palette(id, amount) {
  const opening = progress(amount, 0, 0.36);
  const strip = progress(amount, 0.36, 0.75);
  const separate = progress(amount, 0.75, 1);
  const hingeX = -30.15;
  if (id === 1) return {matrix: identity};
  if (id === 6) return {matrix: translate(0,0,-12*opening)};
  if (id >= 7 && id <= 9) {
    const drop = -28*opening;
    if (id === 7) {
      // Follow the thread lead until the plug clears, then withdraw straight.
      const turns = 3*progress(amount,0.36,0.65);
      const axial = -2.5*turns - 12*progress(amount,0.65,0.75);
      return {matrix: compose(translate(0,axial,drop),rotateY(-2*Math.PI*turns,-1.10,-32.49))};
    }
    return {matrix: translate(0,id === 8 ? 28*strip : 0,drop)};
  }
  if (id === 10) return {matrix: translate(0,102*strip,0)};
  const lid = compose(translate(-22*separate,0,12*separate),rotateY(-Math.PI*0.90*opening,hingeX,0));
  if (id === 3) return {matrix: compose(lid,translate(0,0,-24*separate))};
  if (id === 4 || id === 5) {
    return {matrix: compose(lid,translate(0,(id === 4 ? -1 : 1)*112*strip,0))};
  }
  return {matrix: lid};
}

function mirror(id, amount) {
  const lid = id >= 11;
  const open = progress(amount,0,0.66);
  const lift = progress(amount,0.66,1);
  const height = id === 2 ? 24 : (id===1 || id===11 ? 0 : 12);
  const carried = translate(0,0,height*lift);
  // The exported halves meet at x=40. The mating face is at z=9.8.
  return {matrix: lid ? compose(translate(10*lift,0,0),compose(rotateY(-Math.PI*(1-open),40,9.8),carried)) : carried};
}

function jig(id, amount) {
  const direction = id === 1 ? 1 : -1;
  return {matrix: translate(0,direction*18*progress(amount,0.62,1),direction*9*progress(amount,0,0.62))};
}

const poses = {indexer, palette, mirror, jig};

export function cadPose(assembly, id, amount, seconds = 0) {
  if (assembly === 'quadcopter') return {matrix: translate(...quadcopterOffset(id, amount))};
  return poses[assembly](Number(id),amount,seconds);
}

// Frame around the assembly, independently of its CAD origin.
export function displayPose(project, part, amount, seconds) {
  const pose = cadPose(project.assembly,part.name,amount,seconds);
  const shift = stage(amount,0,0.66);
  const x = project.focus[0] + (project.openCenterX || 0)*shift;
  const [,y,z] = project.focus;
  const view = translate(-x,-17-y,-z);
  let matrix = pose.matrix;
  if (part.name.startsWith('Propeller ')) {
    const [x,y] = part.axis;
    const angle = seconds * 6 * (['Propeller 1','Propeller 2'].includes(part.name) ? 1 : -1);
    const c = Math.cos(angle), s = Math.sin(angle);
    matrix = compose(matrix,[c,s,0,0,-s,c,0,0,0,0,1,0,x-c*x+s*y,y-s*x-c*y,0,1]);
  }
  return {...pose,matrix:compose(view,matrix)};
}
