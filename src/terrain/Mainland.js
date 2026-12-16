// Use a single dry component for all controls so water never cuts off the route.
/** @param {import("./HeightMap.js").default} hm @param {number} waterLevel */
export function mainland(hm, waterLevel) {
  const width = hm.getXsize(),
    height = hm.getZsize();
  const labels = new Int32Array(width * height);
  const queue = new Int32Array(labels.length);
  let largest = 0,
    best = 0,
    id = 0,
    tail = 0;
  /** @param {number} index */
  function visit(index) {
    if (labels[index] || hm.h[index] <= waterLevel) return;
    labels[index] = id;
    queue[tail++] = index;
  }
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] || hm.h[i] <= waterLevel) continue;
    id++;
    tail = 0;
    visit(i);
    for (let head = 0; head < tail; head++) {
      const current = queue[head],
        x = current % width;
      if (x > 0) visit(current - 1);
      if (x < width - 1) visit(current + 1);
      if (current >= width) visit(current - width);
      if (current + width < labels.length) visit(current + width);
    }
    if (tail > largest) {
      largest = tail;
      best = id;
    }
  }
  return (/** @type {number} */ x, /** @type {number} */ z) =>
    best !== 0 && labels[x + width * z] === best;
}
