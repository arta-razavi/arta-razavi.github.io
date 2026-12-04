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
    camera: { yaw: -3 * Math.PI / 4, pitch: 0.615, distance: 210 },
    explodedZoom: 0.38,
  },
  {
    title: "Quadcopter V5",
    description: "The four tubular arms connect to a central battery compartment. The exploded view opens the fuselage, separates the arm assemblies and reveals the batteries and flight-controller stack. The motors and 11-inch three-blade propellers are illustrative. The clockwise and counterclockwise pairs have mirrored blades.",
    model: "quadcopter-v5.mesh", assembly: "quadcopter", focus: [0,-20,18],
    camera: { yaw: Math.PI / 4, pitch: 0.615, distance: 2240 },
    explodedZoom: 0.37, motionStages: [0.48], stageRate: 9,
  },
  {
    title: "Indexing Mechanism",
    description: "Two compliant arms bear against a 24-position cam. The animation approximates their inward deflection from the cam profile as the keyed carrier advances and settles into each detent.",
    model: "indexer.mesh", assembly: "indexer", focus: [0,-4,0],
    camera: { yaw: Math.PI / 4, pitch: 0.615, distance: 134 }, explodedZoom: 0.42,
  },
  {
    title: "Watercolor Palette",
    description: "The hinged case holds two sliding drawers and a removable tray. Under the palette, a separate plate covers the flask, threaded cap and cup.",
    model: "palette.mesh", assembly: "palette", focus: [-5,0,-9], openCenterX: -38,
    camera: { yaw: 0.88, pitch: 0.78, distance: 275 }, explodedZoom: 1.78,
    motionStages: [0.36, 0.75], stageRate: 10,
  },
  {
    title: "Civil Engineering Drawings",
    description: "The west elevation sets out the exterior panel layout. The installation section shows how the siding, insulation, furring and flashings meet the existing wall.",
    drawings: [
      {file: "west-elevation.webp", title: "1022 Main Street West Elevation"},
      {file: "installation-section.webp", title: "Installation Section View"},
    ],
  },
  {
    title: "Pocket Mirror",
    description: "The two halves close face to face with eight mating pairs of magnets. Opening the unmirrored half reveals the glass and the magnet pockets.",
    model: "mirror.mesh", assembly: "mirror", focus: [2,0,9.8], openCenterX: 43,
    camera: { yaw: 0.43, pitch: 0.94, distance: 280 }, explodedZoom: 0.94,
    motionStages: [0.66], stageRate: 10,
  },
  {
    title: "Chopstick Jig",
    description: "The two halves register at a dovetail-shaped joint. The vertical release reveals the retaining profile before the halves separate along the jig’s length.",
    model: "jig.mesh", assembly: "jig", focus: [0,0,-4.5],
    camera: { yaw: 1.15, pitch: 0.75, distance: 620 }, explodedZoom: 0.12,
    motionStages: [0.62], stageRate: 12,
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
