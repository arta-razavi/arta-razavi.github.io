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
  const batterySpread = 14 * Math.max(0, (amount - 0.9) * 10);
  const batteryRetreat = 5 * Math.min(1, amount * 12); // Tailward clearance at the start of the lift.
  for (const [index, {x, y, base, caps}] of corners.entries()) {
    const mount = name === 'Arm Mount ' + (index + 1);
    const arm = name === 'Arm ' + (index + 1);
    const cap = caps.indexOf(name);
    const motor = name === 'Motor ' + (index + 1);
    const prop = name === 'Propeller ' + (index + 1);
    if (motor || prop || mount || arm || name === base || cap >= 0) {
      if (mount) return [x * 36 * separate, y * 23.4 * separate, 0];
      const travel = 86 * release;
      const height = (prop ? 124 : motor ? 72 : arm ? 0 : name === base ? 32 : -32) * release;
      const capGap = cap < 0 ? 0 : (cap === 0 ? 1 : -1) * 12 * separate;
      return [x * (travel + 38 * separate + capGap), y * (travel * 0.65 - capGap), height];
    }
  }

  switch (name) {
    case 'Fuselage Lid Front': return [0, 0, 165 * amount];
    case 'Fuselage Lid Rear': return [0, 68 * separate, 165 * amount];
    case 'Battery 1': return [batterySpread - 1.15 * Math.min(1, amount * 75), batteryRetreat, 75 * amount];
    case 'Battery 2': return [1.0 * Math.min(1, amount * 75) - batterySpread, batteryRetreat, 75 * amount];
    case 'Power Module': return [0, 0, 65 * amount];
    case 'Tail': return [0, 68 * separate, 0];
    case 'FC Bed': return [0, 68 * separate - 8 * Math.min(1, amount * 8), 56 * amount];
    case 'Flight Controller': return [0, 68 * separate, 103 * amount];
    case 'GPS Clamp': return [-12 * release - 6 * Math.min(1, amount * 8), 68 * separate, 45 * amount];
    case 'Nose': return [0, -120 * release, 0];
    case 'Part 9': return [0, -40 * release, 64 * separate];
    case 'VTX': return [0, -15 * release, 34 * separate];
    default: return [0, 0, 0];
  }
}
