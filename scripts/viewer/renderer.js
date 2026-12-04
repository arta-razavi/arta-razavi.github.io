import { displayPose, identity } from './assemblies/poses.js';

// Axial displacement at full explosion, keyed by gearbox part name.
const offsets = {
  'Motor Mount': 108.5,
  'Input Sun': 91.9,
  'Carrier 1 B': 66.7,
  'Planet 1': 59.2,
  'Ring 1': 39.7,
  'Carrier 1 A': 17.7,
  'Bearing Retainer': 8.7,
  'Sun 2': -6.5,
  'Output Carrier B': -34.7,
  'Planet 2': -42.2,
  'Ring 2': -61.7,
  'Output Carrier A': -83.7,
  'Output Bearing Retainer': -92.7,
  'Output Mount': -108.5
};

const wingSection = { WR1: 1, WR2: 2, WR3: 3, WR4: 4, WT: 5, AR1: 3, AR2: 4 };

const vertexShader = `#version 300 es
precision highp float;
in vec3 position;
uniform vec3 origin, camera;
uniform mat4 modelPose;
uniform float springBend;
uniform vec2 center, angles;
uniform float scale, offset, aspect;
out vec3 surface;
vec2 rotateY(vec2 p, float a) {
  return vec2(cos(a)*p.x+sin(a)*p.y, -sin(a)*p.x+cos(a)*p.y);
}
void main() {
  vec3 p=origin+scale*position;
  p.z-=sign(p.z)*springBend*smoothstep(8.,24.,abs(p.z));
  p=(modelPose*vec4(p,1.)).xyz;
  p.xz=rotateY(center+rotateY(p.xz-center,angles.y),angles.x);
  p.y+=offset;
  surface=vec3(p.x,p.z,-p.y);
  vec3 q=surface-vec3(0.,0.,17.);
  vec3 right=vec3(cos(camera.x),0.,-sin(camera.x));
  vec3 outward=vec3(sin(camera.x)*cos(camera.y),sin(camera.y),cos(camera.x)*cos(camera.y));
  float depth=camera.z-dot(q,outward);
  gl_Position=vec4(3.487*dot(q,right)/aspect,3.487*dot(q,cross(outward,right)),1.00020002*depth-2.00020002,depth);
}`;

const fragmentShader = `#version 300 es
precision highp float;
in vec3 surface;
uniform vec4 tint;
uniform float pickId;
out vec4 color;
void main() {
  if (pickId > 0.) { color=vec4(pickId/255.,0.,0.,1.); return; }
  vec3 n=normalize(cross(dFdx(surface),dFdy(surface)));
  float light=.51+.47*max(dot(n,normalize(vec3(.8,1.2,.9))),0.)+.19*max(dot(n,normalize(vec3(-.9,-.3,-.6))),0.);
  color=vec4(tint.rgb*light,tint.a);
}`;

function buildProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}

function rotationRatio(name) {
  if (name === 'Input Sun') return 1;
  if (/^(Carrier 1|Sun 2)/.test(name)) return 1 / 5;
  if (/^Output (Carrier|Mount)/.test(name)) return 1 / 25;
  return 0;
}

// Use the airframe finish for cases, moving components and accent parts.
const finishes = {
  graphite: [0.4, 0.47, 0.52],
  steel: [0.58, 0.65, 0.7],
  silver: [0.72, 0.72, 0.72],
  red: [0.8, 0.22, 0.18],
};

function assemblyColor(assembly, name) {
  const id = Number(name);
  const {graphite, steel, silver, red} = finishes;
  if (assembly === 'quadcopter') {
    if (/^Battery [12]$|^Arm Mount|Flight Controller/.test(name)) return red;
    if (/^Arm [1-4]$|Compartment|Nose|Tail/.test(name)) return graphite;
    if (/Lid|Bed/.test(name)) return steel;
    return silver;
  }
  if (assembly === 'indexer') return id === 2 ? red : (id === 3 ? steel : graphite);
  if (assembly === 'mirror') return id === 1 ? graphite : (id === 11 ? steel : silver);
  if (assembly === 'jig') return id === 1 ? graphite : red;
  if (id === 4 || id === 5) return red;
  if (id === 3 || id === 7 || id === 10) return silver;
  return id === 1 || id === 9 ? graphite : steel;
}

function partColor(part, isAirframe, darkMode) {
  if (isAirframe) {
    if (part.name.startsWith("AR")) return finishes.red;
    if (part.name.startsWith("F")) return finishes.graphite;
    return finishes.steel;
  }
  if (part.gear) return darkMode ? [1, 0.27, 0.27] : [0.84, 0.1, 0.13];
  const gray = part.housing ? 0.72 : 0.53;
  return [gray, gray, gray];
}

export async function createRenderer(canvas, models) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true
  });
  const software = gl ? null : (await import('./software-view.js')).createSoftwareView(canvas);
  const program = gl ? buildProgram(gl) : null;
  const uniforms = gl && Object.fromEntries(['origin', 'scale', 'center', 'angles', 'offset', 'aspect', 'camera', 'tint', 'modelPose', 'springBend', 'pickId'].map(key => [key, gl.getUniformLocation(program, key)]));
  const attribute = gl && gl.getAttribLocation(program, 'position');
  for (const { parts, unpack } of models.filter(Boolean)) {
    const indices = new Map();
    function upload(target, values) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, values, gl.STATIC_DRAW);
      return buffer;
    }
    for (const part of parts) {
      const positions = unpack(part.pos, 3);
      if (software) {
        part.positions = positions;
        part.triangles = unpack(part.indices, 1);
        part.screen = new Float32Array(positions.length);
      } else {
        part.vao = gl.createVertexArray();
        gl.bindVertexArray(part.vao);
        upload(gl.ARRAY_BUFFER, positions);
        gl.enableVertexAttribArray(attribute);
        gl.vertexAttribPointer(attribute, 3, gl.UNSIGNED_SHORT, false, 0, 0);
        const [key] = part.indices;
        if (!indices.has(key)) indices.set(key, upload(gl.ELEMENT_ARRAY_BUFFER, unpack(part.indices, 1)));
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices.get(key));
      }
      part.housing = /Ring|Motor Mount|Bearing/.test(part.name);
      part.gear = /Sun|Planet/.test(part.name);
      part.stage = Number(part.name.match(/^Planet (\d)/)?.[1] || 0);
      part.center = [0, 0];
      if (part.stage) {
        for (const [j, axis] of [0, 2].entries()) {
          let low = 65535,
            high = 0;
          for (let i = axis; i < positions.length; i += 3) {
            low = Math.min(low, positions[i]);
            high = Math.max(high, positions[i]);
          }
          part.center[j] = part.lo[axis] + (low + high) * part.scale / 2;
        }
      }
      part.offset = offsets[part.name.split('.')[0]] || 0;
      part.base = part.lo.slice();
      part.speed = rotationRatio(part.name);
    }
    parts.sort((a, b) => Number(a.housing) - Number(b.housing));
  }
  if (gl) {
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // A single offscreen pixel uses the same geometry, camera and animation as
  // the visible pass. Opaque parts take priority through the translucent housing.
  let pickBuffer;
  const picked = new Uint8Array(4);
  function preparePickBuffer() {
    pickBuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickBuffer);
    for (const [format, attachment] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT]]) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer());
      gl.renderbufferStorage(gl.RENDERBUFFER, format, 1, 1);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, gl.getParameter(gl.RENDERBUFFER_BINDING));
    }
  }

  function render(project, parts, { yaw, pitch, distance }, amount, phase, darkMode, point = null) {
    if (point && software) return software.pick(...point);
    if (point) {
      if (!pickBuffer) preparePickBuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, pickBuffer);
      gl.viewport(-point[0], -(canvas.height-1-point[1]), canvas.width, canvas.height);
      gl.disable(gl.BLEND);
    }
    const isAirframe = project.assembly === "airframe";
    const portraitFit = project.focus ? Math.max(1, canvas.height/canvas.width) : 1;
    const cameraDistance = distance * (1 + project.explodedZoom * amount) * portraitFit;
    if (software) {
      software.begin(yaw, pitch, cameraDistance);
    } else {
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(uniforms.aspect, canvas.width / canvas.height);
      gl.uniform3f(uniforms.camera, yaw, pitch, cameraDistance);
    }
    let partId = 0;
    for (const part of parts) {
      partId++;
      const ghost = part.housing;
      if (isAirframe) {
        const shift = Math.max(0, 2 * amount - 1),
          retreat = Math.min(1, 2 * amount);
        const span = wingSection[part.name] || 0;
        part.lo[0] = part.base[0] + (span * 6.5 - 15) * shift;
        part.lo[1] = part.base[1];
        if (part.name.startsWith('F')) {
          part.lo[1] += (Number(part.name[1]) - 1) * 7.5 * shift;
        } else if (part.name.startsWith('AR')) {
          part.lo[1] -= 9.5 * retreat;
        }
      }
      const orbit = part.stage === 1 ? phase / 5 : phase / 25;
      const spin = part.stage ? -(2 / 3) * ((part.stage === 1 ? phase : phase / 5) - orbit) : 0;
      const pose = project.focus ? displayPose(project,part,amount,phase) : null;
      const rgb = pose ? assemblyColor(project.assembly, part.name) : partColor(part, isAirframe, darkMode);
      if (software) {
        software.draw(part, part.stage ? orbit : phase * part.speed, spin, part.offset * amount, rgb, ghost, pose, project.assembly === "gearbox" ? partId : 0);
        continue;
      }
      gl.uniformMatrix4fv(uniforms.modelPose, false, pose?.matrix || identity);
      gl.uniform1f(uniforms.springBend, pose?.bend || 0);
      gl.bindVertexArray(part.vao);
      gl.uniform3fv(uniforms.origin, part.lo);
      gl.uniform1f(uniforms.scale, part.scale);
      gl.uniform2fv(uniforms.center, part.center);
      gl.uniform2f(uniforms.angles, part.stage ? orbit : phase * part.speed, spin);
      gl.uniform1f(uniforms.offset, part.offset * amount);
      gl.uniform4f(uniforms.tint, ...rgb, ghost ? .17 : 1);
      gl.uniform1f(uniforms.pickId, point ? partId : 0);
      if (point) gl.depthRange(ghost ? 0.5 : 0, ghost ? 1 : 0.49);
      gl.depthMask(point ? true : !ghost);
      gl.drawElements(gl.TRIANGLES, part.indices[1], gl.UNSIGNED_SHORT, 0);
    }
    if (point) {
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,picked);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.depthRange(0,1);
      gl.enable(gl.BLEND);
      return picked[0];
    }
    if (software) software.end();
  }
  return {
    render,
    software: Boolean(software),
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      if (gl) gl.viewport(0, 0, width, height);
    }
  };
}
