import { config } from "../config.js";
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
