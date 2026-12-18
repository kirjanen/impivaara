import { config } from "../config.js";
import { GameState } from "../orienteering/RaceClock.js";

/** @param {import("../orienteering/Race.js").Race} race
 * @param {import("../orienteering/Map.js").default} map
 * @param {()=>void} returnToMenu */
export function showRoute(race, map, returnToMenu) {
  const dialog = /** @type {HTMLDialogElement} */ (document.getElementById("route-map"));
  dialog.getElementsByTagName("strong")[0].textContent =
    race.state === GameState.RETIRED ? "Keskeytyskohta" : "Maali";
  const canvas = dialog.getElementsByTagName("canvas")[0];
  const size = 2048;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Reittikartan piirto epäonnistui");
  const paper = /** @type {CanvasRenderingContext2D} */ (map.paperTexture.getContext());
  ctx.drawImage(paper.canvas, 0, 0, size, size);
  drawRoute(ctx, size, race.route, race.lastPosition);
  dialog.addEventListener(
    "close",
    () => {
      canvas.width = canvas.height = 0;
      returnToMenu();
    },
    { once: true },
  );
  dialog.showModal();
}

/** @param {CanvasRenderingContext2D} ctx @param {number} size @param {{x:number,z:number}[]} route @param {{x:number,z:number}} end */
export function drawRoute(ctx, size, route, end) {
  const scale = size / config.terrain.size;
  ctx.scale(scale, scale);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const { x, z } of route) ctx.lineTo(x, config.terrain.size - z);
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#ffffffbb";
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#d51a35";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(end.x, config.terrain.size - end.z, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#082838";
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 3;
  ctx.stroke();
}
