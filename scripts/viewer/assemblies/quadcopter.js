// CAD millimetres. Each corner uses the direction of its exported arm tube.
// The numbered parts are the motor clamp bodies from the same Part Studio.
const corners = [
  {x: -1, y: -1, base: 'Part 29', caps: ['Part 28', 'Part 30']},
  {x:  1, y:  1, base: 'Part 26', caps: ['Part 25', 'Part 27']},
  {x:  1, y: -1, base: 'MM Base', caps: ['MM Cap 1', 'MM Cap 2']},
  {x: -1, y:  1, base: 'Part 32', caps: ['Part 31', 'Part 33']},
];

export function quadcopterOffset(name, amount) {
  const release = Math.min(1, amount / 0.48);
  const separate = Math.max(0, (amount - 0.48) / 0.52);
  for (const [index, {x, y, base, caps}] of corners.entries()) {
    const mount = name === 'Arm Mount ' + (index + 1);
    const arm = name === 'Arm ' + (index + 1);
    const cap = caps.indexOf(name);
    if (mount || arm || name === base || cap >= 0) {
      if (mount) return [0, 0, 0];
      const travel = 86 * release;
      const height = arm ? 0 : name === base ? 32 * release : -32 * release;
      return [x * (travel + 38 * separate), y * travel * 0.65, height];
    }
  }

  switch (name) {
    case 'Fuselage Lid Front': return [0, 0, 150 * release];
    case 'Fuselage Lid Rear': return [0, 68 * separate, 150 * release];
    case 'Tail':
    case 'FC Bed':
    case 'Flight Controller':
    case 'GPS Clamp': return [0, 68 * separate, 0];
    // The two nose inserts stay seated in the nose shell.
    case 'Nose':
    case 'Part 9':
    case 'VTX': return [0, -60 * separate, 0];
    default: return [0, 0, 0];
  }
}
