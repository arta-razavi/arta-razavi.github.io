// Projects appear in this order in the showcase. Camera angles are in radians.
export const projects = [
  {
    title: "25:1 Dual-Stage Planetary Gearbox",
    description: "I designed this two-stage, 25:1 planetary gearbox for our UBC autonomous robot. The arm delivered 5 N·m of measured torque with less than 0.5° of backlash.",
    model: "gearbox.mesh",
    assembly: "gearbox",
    camera: { yaw: Math.PI / 4, pitch: 0.615, distance: 190 },
    explodedZoom: 2.2,
  },
  {
    title: "XP0 UAV airframe",
    description: "This view shows the ten airframe parts from my XP0 Part Studio. The fuselage, wing and aileron sections retain their exported positions. The exploded view separates them in two stages.",
    model: "xp0.mesh",
    assembly: "airframe",
    camera: { yaw: 0.32, pitch: 0.84, distance: 210 },
    explodedZoom: 0.38,
  },
];

// Each hold begins when the assembly reaches its requested pose.
export const showcaseTiming = {
  assembledMs: 4000,
  explodedMs: 4000,
  reassembledMs: 3000,
  resumeAfterInteractionMs: 30000,
  slideMs: 520,
};
