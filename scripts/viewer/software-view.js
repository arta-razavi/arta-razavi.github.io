// Rasterize the same model when a browser cannot create a WebGL context.


export function createSoftwareView(canvas) {
  const context = canvas.getContext('2d', {
    alpha: true
  });
  if (!context) throw Error('Canvas unavailable');
  let image, ids, ghostDepth, depth, width, height, cam;

  function begin(yaw, pitch, distance) {
    if (width !== canvas.width || height !== canvas.height) {
      width = canvas.width;
      height = canvas.height;
      image = context.createImageData(width, height);
      ids = new Uint8Array(width * height);
      ghostDepth = new Float32Array(width * height);
      depth = new Float32Array(width * height);
    }
    image.data.fill(0);
    depth.fill(0);
    ids.fill(0);
    ghostDepth.fill(0);
    cam = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), distance];
  }

  function draw(part, orbit, spin, slide, rgb, ghost, pose, partId) {
    const [cy, sy, cp, sp, dist] = cam;
    const co = Math.cos(orbit),
      so = Math.sin(orbit),
      cs = Math.cos(spin),
      ss = Math.sin(spin);
    const [cx, cz] = part.center,
      [x0, y0, z0] = part.lo;
    const p = part.positions,
      screen = part.screen;
    const focal = height * 1.7435;
    for (let i = 0; i < p.length; i += 3) {
      let px = p[i]*part.scale+x0, py = p[i+1]*part.scale+y0, pz = p[i+2]*part.scale+z0;
      if (pose) {
        const m = pose.matrix;
        if (pose.bend) {
          const w = Math.max(0,Math.min(1,(Math.abs(pz)-8)/16));
          pz -= Math.sign(pz)*pose.bend*w*w*(3-2*w);
        }
        const x = m[0]*px+m[4]*py+m[8]*pz+m[12];
        const y = m[1]*px+m[5]*py+m[9]*pz+m[13];
        pz = m[2]*px+m[6]*py+m[10]*pz+m[14]; px=x; py=y;
      }
      const x = px-cx, z = pz-cz;
      const u = cs * x + ss * z + cx,
        v = -ss * x + cs * z + cz;
      const wx = co * u + so * v,
        wy = -so * u + co * v,
        wz = -(py+slide) - 17;
      const right = cy * wx - sy * wz,
        radial = sy * wx + cy * wz;
      const inv = 1 / (dist - cp * radial - sp * wy);
      screen[i] = width * .5 + right * focal * inv;
      screen[i + 1] = height * .5 - (cp * wy - sp * radial) * focal * inv;
      screen[i + 2] = inv;
    }
    const ix = part.triangles,
      pixels = image.data;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3,
        b = ix[i + 1] * 3,
        c = ix[i + 2] * 3;
      const ax = screen[a],
        ay = screen[a + 1],
        az = screen[a + 2];
      const dx = screen[b] - ax,
        dy = screen[b + 1] - ay,
        ex = screen[c] - ax,
        ey = screen[c + 1] - ay;
      const area = dx * ey - dy * ex;
      if (area >= -.025) continue;
      const xmin = Math.max(0, Math.ceil(ax + Math.min(0, dx, ex))),
        xmax = Math.min(width - 1, Math.floor(ax + Math.max(0, dx, ex)));
      const ymin = Math.max(0, Math.ceil(ay + Math.min(0, dy, ey))),
        ymax = Math.min(height - 1, Math.floor(ay + Math.max(0, dy, ey)));
      if (xmin > xmax || ymin > ymax) continue;
      const dz = screen[b + 2] - az,
        ez = screen[c + 2] - az;
      const gx = (dz * ey - ez * dy) / area,
        gy = (ez * dx - dz * ex) / area;
      const nx = -gx * focal / az,
        ny = gy * focal / az;
      const light = .48 + .58 * Math.max(0, (-.35 * nx + .62 * ny + .7) / Math.hypot(nx, ny, 1));
      const r = 255 * rgb[0] * light,
        g = 255 * rgb[1] * light,
        bl = 255 * rgb[2] * light;
      for (let y = ymin; y <= ymax; y++) {
        for (let x = xmin; x <= xmax; x++) {
          const px = x - ax,
            py = y - ay;
          const u = (px * ey - py * ex) / area,
            v = (py * dx - px * dy) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const j = y * width + x,
            inv = az + gx * px + gy * py;
          if (inv <= depth[j]) continue;
          if (partId && (!ghost || (!depth[j] && inv > ghostDepth[j]))) {
            ids[j] = partId;
            if (ghost) ghostDepth[j] = inv;
          }
          const k = j * 4;
          if (ghost && pixels[k + 3]) {
            pixels[k] = pixels[k] * .84 + r * .16;
            pixels[k + 1] = pixels[k + 1] * .84 + g * .16;
            pixels[k + 2] = pixels[k + 2] * .84 + bl * .16;
          } else {
            pixels[k] = r;
            pixels[k + 1] = g;
            pixels[k + 2] = bl;
            pixels[k + 3] = ghost ? 48 : 255;
          }
          if (!ghost) depth[j] = inv;
        }
      }
    }
  }
  return {
    pick(x,y) { return ids?.[y*width+x] || 0; },
    begin,
    draw,
    end() {
      context.putImageData(image, 0, 0);
    }
  };
}
