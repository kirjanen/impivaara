export const config = {
  terrain: { size: 1024, waterLevel: 0, minLandHeight: 5 },
  forest: { pines: 1600, spruces: 2000, rocks: 300, pebbles: 240 },
  rocks: {
    largeFraction: 0.2,
    pebbleMin: 0.3,
    pebbleMax: 0.7,
    minScale: 1,
    maxScale: 2.5,
    largeScale: 1.8,
  },
  player: { speed: 0.6, eyeHeight: 2, swimEyeRatio: 0.3, swimSpeedRatio: 0.1 },
  headLight: { angle: Math.PI / 3, range: 80, intensity: 0.8 },
  game: {
    countdownSeconds: 5,
    goSeconds: 1,
    punchRadius: 3,
    flagClearance: 4,
    flagOffset: 2.5,
  },
  map: {
    resolution: 4096,
    paperSize: 1.4,
    rockRadius: { small: 3.25, large: 5 },
    showPlayer: true,
  },
};
