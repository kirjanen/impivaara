import { HeightMap } from "./HeightMap.js";
import { config } from "../config.js";
import { randomStream } from "../seeds.js";
/** @param {string} seed */
export function elevation(seed) {
  const random = randomStream(seed, "elevation");
  const hm32 = new HeightMap(32, 32);
  hm32.randomize(random);
  hm32.setEdge(0.5);
  hm32.smooth(5);
  hm32.multiply(15.0);

  const hm128 = new HeightMap(128, 128);
  hm128.randomize(random);
  hm128.setEdge(0.5);
  hm128.multiply(2.0);
  hm128.addHeightMap(hm32);
  hm128.smooth(5);
  hm128.multiply(3.0);

  const hm256 = new HeightMap(256, 256);
  hm256.randomize(random);
  hm256.setEdge(0.5);
  hm256.multiply(0.5);
  hm256.addHeightMap(hm128);
  hm256.smooth(5);
  hm256.multiply(1.0);

  const hm = new HeightMap(config.terrain.size, config.terrain.size);
  hm.randomize(random);
  hm.setEdge(0.5);
  hm.multiply(0.4);
  hm.addHeightMap(hm256);
  hm.smooth(6);
  hm.multiply(5.0);

  // Adjust to that 10% is under zero (water)
  const max = hm.getMax();
  const min = hm.getMin();

  hm.decrease(min + 0.3 * (max - min));

  return hm;
}
