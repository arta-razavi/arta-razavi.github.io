const viewport = document.querySelector('#vp');
const panel=document.querySelector('#showcase');
const explode=document.querySelector('#exp');
const info=document.querySelector('#info');
const projects=[
  {file:'gearbox.mesh',title:'25:1 Dual-Stage Planetary Gearbox',description:'I designed this two-stage, 25:1 planetary gearbox for our UBC autonomous robot. The arm delivered 5 N·m of measured torque with less than 0.5° of backlash.'},
  {file:'xp0.mesh',title:'XP0 UAV airframe',description:'This view shows the ten airframe parts from my XP0 Part Studio. The fuselage, wing and aileron sections retain their exported positions. The exploded view separates them in two stages.'}
];

const offsets = {
  'Motor Mount':108.5, 'Input Sun':91.9, 'Carrier 1 B':66.7, 'Planet 1':59.2,
  'Ring 1':39.7, 'Carrier 1 A':17.7, 'Bearing Retainer':8.7, 'Sun 2':-6.5,
  'Output Carrier B':-34.7, 'Planet 2':-42.2, 'Ring 2':-61.7,
  'Output Carrier A':-83.7, 'Output Bearing Retainer':-92.7, 'Output Mount':-108.5
};

const vertexShader = `#version 300 es
precision highp float;
in vec3 position;
uniform vec3 origin, camera;
uniform vec2 center, angles;
uniform float scale, offset, aspect;
out vec3 surface;
vec2 rotateY(vec2 p, float a) {
  return vec2(cos(a)*p.x+sin(a)*p.y, -sin(a)*p.x+cos(a)*p.y);
}
void main() {
  vec3 p=origin+scale*position;
  p.xz=rotateY(center+rotateY(p.xz-center,angles.y),angles.x);
  p.y+=offset;
  surface=vec3(p.x,p.z,-p.y);
  vec3 q=surface-vec3(0.,0.,17.);
  vec3 right=vec3(cos(camera.x),0.,-sin(camera.x));
  vec3 outward=vec3(sin(camera.x)*cos(camera.y),sin(camera.y),cos(camera.x)*cos(camera.y));
  float depth=camera.z-dot(q,outward);
  gl_Position=vec4(3.487*dot(q,right)/aspect,3.487*dot(q,cross(outward,right)),1.001334*depth-2.001334,depth);
}`;
const fragmentShader = `#version 300 es
precision highp float;
in vec3 surface;
uniform vec4 tint;
out vec4 color;
void main() {
  vec3 n=normalize(cross(dFdx(surface),dFdy(surface)));
  float light=.51+.47*max(dot(n,normalize(vec3(.8,1.2,.9))),0.)+.19*max(dot(n,normalize(vec3(-.9,-.3,-.6))),0.);
  color=vec4(tint.rgb*light,tint.a);
}`;

function buildProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vertexShader],[gl.FRAGMENT_SHADER,fragmentShader]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}

async function readModel(file) {
  const response=await fetch(new URL(file,import.meta.url));
  if(!response.ok) throw Error('Model unavailable');
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size=new DataView(bytes).getUint32(0,true);
  const parts=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
  const payload=new Uint8Array(bytes,4+size);
  function unpack([offset,length],stride) {
    const values=new Uint16Array(length);
    const rows=length/stride;
    for(let axis=0;axis<stride;axis++) {
      let last=0;
      for(let row=0;row<rows;row++) {
        const k=offset+axis*rows+row;
        last=(last+payload[k]+(payload[k+length]<<8))&65535;
        values[row*stride+axis]=last;
      }
    }
    return values;
  }
  return {parts,unpack};
}

async function start() {
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  const software=gl?null:(await import('./software-view.js')).createSoftwareView(canvas);
  const program=gl?buildProgram(gl):null;
  const uniforms=gl && Object.fromEntries(['origin','scale','center','angles','offset','aspect','camera','tint']
    .map(key=>[key,gl.getUniformLocation(program,key)]));
  const attribute=gl && gl.getAttribLocation(program,'position');
  const models=await Promise.all(projects.map(project=>readModel(project.file)));
  for(const {parts,unpack} of models){
  const indices=new Map();
  function upload(target,values) {
    const buffer=gl.createBuffer();
    gl.bindBuffer(target,buffer);
    gl.bufferData(target,values,gl.STATIC_DRAW);
    return buffer;
  }
  for(const part of parts) {
    const positions=unpack(part.pos,3);
    if(software){
      part.positions=positions;
      part.triangles=unpack(part.indices,1);
      part.screen=new Float32Array(positions.length);
    }else{
    part.vao=gl.createVertexArray();
    gl.bindVertexArray(part.vao);
    upload(gl.ARRAY_BUFFER,positions);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,3,gl.UNSIGNED_SHORT,false,0,0);
    const [key]=part.indices;
    if(!indices.has(key)) indices.set(key,upload(gl.ELEMENT_ARRAY_BUFFER,unpack(part.indices,1)));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices.get(key));
    }
    part.housing=/Ring|Motor Mount|Bearing/.test(part.name);
    part.gear=/Sun|Planet/.test(part.name);
    part.stage=Number(part.name.match(/^Planet (\d)/)?.[1]||0);
    part.center=[0,0];
    if(part.stage) {
      for(const [j,axis] of [0,2].entries()) {
        let low=65535,high=0;
        for(let i=axis;i<positions.length;i+=3) {
          low=Math.min(low,positions[i]);high=Math.max(high,positions[i]);
        }
        part.center[j]=part.lo[axis]+(low+high)*part.scale/2;
      }
    }
    part.offset=offsets[part.name.split('.')[0]]||0;
    part.base=part.lo.slice();
    part.speed=part.name==='Input Sun'?1:/^(Carrier 1|Sun 2)/.test(part.name)?1/5:/^Output (Carrier|Mount)/.test(part.name)?1/25:0;
  }
  parts.sort((a,b)=>Number(a.housing)-Number(b.housing));
  }
  if(gl){
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',projects[0].title);
  const track=viewport.querySelector('.project-track');
  const slide=track.querySelector('.project-slide');
  const title=slide.querySelector('.project-title');
  slide.append(canvas);
  let index=0, queuedDirection=0, transitioning=false, autoPhase=0, due=0, idleUntil=0;
  let parts=models[0].parts;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dark=matchMedia('(prefers-color-scheme: dark)');
  let playing=!reduced, expanded=false, amount=0, phase=0, distance=190;
  let yaw=Math.PI/4,pitch=.615, frame=0,visible=true,lastTime=0;
  let dirty=true;
  function invalidate(){dirty=true;redraw();}
  function redraw(){
    if(!frame && visible && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function draw(now){
    frame=0;
    if(software && lastTime && now-lastTime<50){redraw();return;}
    const dt=lastTime?Math.min((now-lastTime)/1000,.05):0;
    lastTime=now;
    if(!info.open && !transitioning && now>=idleUntil && !reduced){
      if(autoPhase===0){setExpanded(false);autoPhase=1;due=0;}
      else if(autoPhase===1 && amount===0){due ||= now+4000;if(now>=due){setExpanded(true);autoPhase=2;due=0;}}
      else if(autoPhase===2 && amount===1){due ||= now+4000;if(now>=due){setExpanded(false);autoPhase=3;due=0;}}
      else if(autoPhase===3 && amount===0){due ||= now+3000;if(now>=due){switchProject(1);return;}}
    }
    const rotating=playing && !index && !transitioning;
    if(rotating)phase+=2.1*dt;
    const target=Number(expanded);
    const moving=amount!==target;
    amount=reduced||Math.abs(target-amount)<.001?target:amount+(target-amount)*Math.min(1,dt*6);
    if(dirty || rotating || moving){
      renderModel();
      dirty=false;
    }
    if(!panel.classList.contains('ready')) panel.classList.add('ready');
    if(!reduced||target!==amount) redraw();
  }
  function renderModel(){
    if(software){
      software.begin(yaw,pitch,distance*(1+(index?.38:2.2)*amount));
    }else{
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(uniforms.aspect,canvas.width/canvas.height);
    gl.uniform3f(uniforms.camera,yaw,pitch,distance*(1+(index?.38:2.2)*amount));
    }
    for(const part of parts){
      const ghost=part.housing;
      if(index){
        const shift=Math.max(0,2*amount-1), retreat=Math.min(1,2*amount);
        const span={WR1:1,WR2:2,WR3:3,WR4:4,WT:5,AR1:3,AR2:4}[part.name]||0;
        part.lo[0]=part.base[0]+(span*6.5-15)*shift;
        part.lo[1]=part.base[1]+(part.name.startsWith('F')?(Number(part.name[1])-1)*7.5*shift:part.name.startsWith('AR')?-9.5*retreat:0);
      }
      const orbit=part.stage===1?phase/5:phase/25;
      const spin=part.stage?-(2/3)*((part.stage===1?phase:phase/5)-orbit):0;
      const gray=part.housing?.72:.53;
      const rgb=index?(part.name.startsWith('AR')?[.8,.22,.18]:part.name.startsWith('F')?[.40,.47,.52]:[.58,.65,.70]):part.gear?(dark.matches?[1,.27,.27]:[.84,.1,.13]):[gray,gray,gray];
      if(software){
        software.draw(part,part.stage?orbit:phase*part.speed,spin,part.offset*amount,rgb,ghost);
        continue;
      }
      gl.bindVertexArray(part.vao);
      gl.uniform3fv(uniforms.origin,part.lo);
      gl.uniform1f(uniforms.scale,part.scale);
      gl.uniform2fv(uniforms.center,part.center);
      gl.uniform2f(uniforms.angles,part.stage?orbit:phase*part.speed,spin);
      gl.uniform1f(uniforms.offset,part.offset*amount);
      gl.uniform4f(uniforms.tint,...rgb,ghost?.17:1);
      gl.depthMask(!ghost);
      gl.drawElements(gl.TRIANGLES,part.indices[1],gl.UNSIGNED_SHORT,0);
    }
    if(software)software.end();
  }
  function setExpanded(value){
    expanded=value;explode.textContent=value?'Assemble':'Explode';explode.setAttribute('aria-pressed',String(value));redraw();
  }
  function interaction(){idleUntil=performance.now()+30000;autoPhase=0;due=0;redraw();}
  async function switchProject(dir){
    if(transitioning){queuedDirection=dir;return;}
    transitioning=true;
    let outgoing;
    if(!reduced){
      outgoing=slide.cloneNode(false);
      outgoing.setAttribute('aria-hidden','true');
      const snapshot=document.createElement('canvas');
      snapshot.width=canvas.width;
      snapshot.height=canvas.height;
      // WebGL may discard its back buffer after compositing. Copy a fresh frame.
      renderModel();
      snapshot.getContext('2d').drawImage(canvas,0,0);
      outgoing.append(title.cloneNode(true),snapshot);
      track.prepend(outgoing);
      slide.style.transform='translateX('+dir*100+'%)';
    }
    index=(index+dir+models.length)%models.length;
    parts=models[index].parts;
    distance=index?210:190;yaw=index?.32:Math.PI/4;pitch=index?.84:.615;
    amount=0;setExpanded(false);
    title.textContent=projects[index].title;
    canvas.setAttribute('aria-label',projects[index].title);
    renderModel();
    if(outgoing){
      const belt=track.animate([{transform:'translateX(0)'},{transform:'translateX('+(-dir*100)+'%)'}],
        {duration:520,easing:'ease-in-out',fill:'forwards'});
      await belt.finished.catch(()=>{});
      outgoing.remove();
      slide.style.transform='';
      belt.cancel();
    }
    transitioning=false;autoPhase=0;due=0;redraw();
    const next=queuedDirection;
    queuedDirection=0;
    if(next)switchProject(next);
  }
  for(const event of ['pointerdown','keydown','wheel','click'])panel.addEventListener(event,interaction,{passive:true});
  panel.addEventListener('pointermove',e=>{if(e.buttons)interaction();});
  document.querySelector('#next').onclick=()=>switchProject(1);
  explode.onclick=()=>setExpanded(!expanded);
  document.querySelector('#more').onclick=()=>{
    info.querySelector('h2').textContent=projects[index].title;
    info.querySelector('p').textContent=projects[index].description;info.showModal();
  };
  document.querySelector('#close-info').onclick=()=>info.close();
  info.addEventListener('close',interaction);
  function move(dx,dy){yaw-=dx*.009;pitch=Math.max(-1.54,Math.min(1.54,pitch+dy*.009));invalidate();}
  function zoom(factor){distance=Math.max(75,Math.min(435,distance*factor));invalidate();}
  const pointers=new Map();
  function span(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});};
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);
    if(!old)return;
    const before=pointers.size===2?span():0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1)move(e.clientX-old.x,e.clientY-old.y);
    else if(before && span()>0)zoom(before/span());
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(Math.max(-1,Math.min(1,e.deltaY*.001))));},{passive:false});
  canvas.onkeydown=e=>{
    const action={ArrowLeft:()=>move(-6,0),ArrowRight:()=>move(6,0),ArrowUp:()=>move(0,6),ArrowDown:()=>move(0,-6),'+':()=>zoom(.9),'=':()=>zoom(.9),'-':()=>zoom(1.1)}[e.key];
    if(action){e.preventDefault();action();}
  };
  function resize(){
    const ratio=software?Math.min(devicePixelRatio,540/viewport.clientWidth):Math.min(devicePixelRatio,2);
    const width=Math.max(1,Math.round(viewport.clientWidth*ratio));
    const height=Math.max(1,Math.round(viewport.clientHeight*ratio));
    if(width===canvas.width && height===canvas.height)return;
    canvas.width=width;canvas.height=height;
    if(gl)gl.viewport(0,0,canvas.width,canvas.height);
    // Resizing clears the canvas, including while the entrance animation is paused.
    renderModel();
    dirty=false;
    redraw();
  }
  // Render once after both meshes are prepared. The entrance transform places
  // the viewport offscreen, so intersection callbacks cannot start this frame.
  resize();
  cancelAnimationFrame(frame);
  frame=0;
  draw(performance.now());
  new ResizeObserver(resize).observe(viewport);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;lastTime=0;redraw();}).observe(viewport);
  document.addEventListener('visibilitychange',()=>{lastTime=0;redraw();});
  dark.addEventListener('change',invalidate);
  canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(frame);visible=false;canvas.hidden=true;panel.textContent='3D view interrupted. Reload to try again.';});
}
start().catch(error=>{console.warn(error);panel.textContent='The project viewer could not load. Refresh to try again.';panel.classList.add('ready');});
