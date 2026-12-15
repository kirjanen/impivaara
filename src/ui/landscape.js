/** Draw the menu once per viewport size, independently of the course generator.
 * @param {HTMLCanvasElement} canvas
 */
export function drawLandscape(canvas) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const ratio = Math.min(window.devicePixelRatio, 2);
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  const w = (900 * innerWidth) / innerHeight;
  const scale = canvas.height / 900;
  c.scale(scale, scale);
  let seed = 314;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /** @param {number[][]} points @param {string} color */
  function polygon(points, color) {
    if (!c) return;
    c.fillStyle = color;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill();
  }
  const moon = w * 0.715;
  const sky = c.createLinearGradient(0, 0, 0, 600);
  sky.addColorStop(0, "#06142b");
  sky.addColorStop(0.52, "#205270");
  sky.addColorStop(0.87, "#79b4bd");
  sky.addColorStop(1, "#eba775");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, 900);
  for (let i = 0; i < 460; i++) {
    c.fillStyle = "rgba(215,245,255," + rand() * 0.83 + ")";
    const size = rand() ** 3 * 2 + 0.6;
    c.fillRect(rand() * w, rand() * 400, size, size);
  }
  const glow = c.createRadialGradient(moon, 214, 44, moon, 214, 285);
  glow.addColorStop(0, "#dcffff65");
  glow.addColorStop(1, "#c0fffb00");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, 600);
  c.fillStyle = "#fffbe0";
  c.beginPath();
  c.arc(moon, 214, 53, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 55; i++) {
    const x = moon + (rand() - 0.5) * 1000,
      y = 245 + rand() * 200;
    polygon(
      [
        [x, y],
        [x + rand() * 180, y - rand() * 8],
        [x + rand() * 370, y + 1],
      ],
      "#ddffff12",
    );
  }
  /** @param {number} x @param {number} y @param {number} h @param {string} color */
  function spruce(x, y, h, color) {
    if (!c) return;
    c.fillStyle = color;
    c.fillRect(x - h * 0.011, y - h * 0.96, h * 0.022, h);
    for (const dir of [-1, 1]) {
      const points = [[x, y - h]];
      for (let j = 1; j <= 16; j++) {
        const f = j / 18,
          dx = h * dir * (0.016 + f * 0.18) * (0.68 + rand() * 0.4),
          dy = y - h + h * f;
        points.push(
          [x + dx * 0.62, dy - h * 0.04],
          [x + dx, dy],
          [x + dx * 0.69, dy - h * 0.006],
          [x + dx * 0.85, dy + h * 0.026],
          [x + dx * 0.34, dy],
        );
      }
      points.push([x, y - h * 0.1]);
      polygon(points, color);
    }
  }
  for (const [i, color] of ["#497f90", "#2e6577", "#154658", "#093344"].entries()) {
    for (let x = 0; x < w + 4; x += 3) {
      const y =
        380 +
        i * 53 +
        Math.sin(x * 0.006 + i) * 52 +
        Math.sin(x * 0.016 + i) * 15 +
        rand() * 3;
      c.fillStyle = color;
      c.fillRect(x, y, 4, 900 - y);
      spruce(x, y + 3, 4 + rand() * (7 + i * i * 4), color);
    }
  }
  const lake = c.createLinearGradient(0, 560, 0, 780);
  lake.addColorStop(0, "#508997");
  lake.addColorStop(1, "#0a3346");
  c.fillStyle = lake;
  c.fillRect(0, 560, w, 340);
  for (let i = 0; i < 1200; i++) {
    const x = rand() * w,
      y = 560 + rand() * 190;
    c.fillStyle = Math.abs(x - moon) < rand() * 90 ? "#e8ffff66" : "#081f342c";
    c.fillRect(x, y, rand() * 47, rand() * 2);
  }
  for (const dir of [-1, 1]) {
    const edge = dir === 1 ? w : 0;
    for (let x = 0; x < w * (dir === 1 ? 0.26 : 0.55); x += 4) {
      const y = 620 - x * 0.09;
      c.fillStyle = "#092838";
      c.fillRect(edge - dir * x, y - 28, 5, 46);
      spruce(
        edge - dir * x,
        y - 20,
        (1 - x / (w * 0.6)) * (rand() * 200 + 60),
        "#092838",
      );
    }
  }
  for (let x = 0; x < w; x += 2) {
    const y =
      710 +
      50 * Math.sin(x * 0.007) +
      12 * Math.sin(x * 0.024) -
      Math.max(0, x - w * 0.76) * 0.46;
    c.fillStyle = "#041922";
    c.fillRect(x, y, 3, 900 - y);
    polygon(
      [
        [x, y + 1],
        [x + rand() * 10 - 5, y - rand() * 14],
        [x + 4, y + 2],
      ],
      "#041922",
    );
  }
  for (const [x, y, h] of [
    [0.98, 640, 655],
    [0.9, 674, 383],
    [0.83, 710, 290],
    [0.48, 730, 270],
    [0.55, 725, 174],
    [0.06, 760, 720],
    [0.2, 740, 490],
  ])
    spruce(x * w, y, h, "#041922");
  // Orienteering marker suspended from a wooden support.
  if (w < 900) {
    c.translate(w * 0.69, 822);
    c.scale(0.61, 0.61);
  } else {
    c.translate(w * 0.748, 745);
  }
  c.rotate(0.055);
  c.fillStyle = "#403630";
  c.fillRect(-18, -280, 15, 318);
  c.fillStyle = "#af9270";
  c.fillRect(-18, -280, 4, 318);
  c.fillStyle = "#957b5b";
  c.fillRect(-31, -278, 126, 6);
  c.strokeStyle = "#c1d3cb";
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(6, -211);
  c.lineTo(58, -273);
  c.lineTo(123, -222);
  c.stroke();
  polygon(
    [
      [5, -212],
      [86, -199],
      [85, -100],
      [6, -115],
    ],
    "#fff6dc",
  );
  polygon(
    [
      [86, -199],
      [124, -223],
      [123, -132],
      [85, -100],
    ],
    "#cbd5d3",
  );
  polygon(
    [
      [5, -212],
      [6, -115],
      [85, -100],
    ],
    "#ff712d",
  );
  polygon(
    [
      [85, -100],
      [124, -223],
      [123, -132],
    ],
    "#d94213",
  );
}
