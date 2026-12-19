import { useLayoutEffect, useRef, useState } from "react";
import { Dialog } from "./Dialog.jsx";
import { drawSavedRoute } from "./Courses.js";
import { drawRoute } from "./RouteMap.js";
import { GameState } from "../orienteering/RaceClock.js";

/** @param {{id:number,title:string,onClose:()=>void}} props */
export function SavedRoute({ id, title, onClose }) {
  const ref = useRef(/** @type {HTMLCanvasElement|null} */ (null));
  const [status, setStatus] = useState("Piirretään karttaa…");
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const controller = new AbortController();
    drawSavedRoute(id, canvas, controller.signal).then(
      () => {
        if (!controller.signal.aborted) setStatus("");
      },
      () => {
        if (!controller.signal.aborted) setStatus("Reitin avaaminen epäonnistui.");
      },
    );
    return () => {
      controller.abort();
      canvas.width = canvas.height = 0;
    };
  }, [id]);
  return (
    <Dialog id="saved-route" title={title} onClose={onClose} back="TAKAISIN TULOKSIIN">
      {status && <p role="status">{status}</p>}
      <canvas
        ref={ref}
        style={status ? { display: "none" } : undefined}
        aria-label="Kilpailijan reitti kartalla"
      />
    </Dialog>
  );
}

/** @param {{race:import("../orienteering/Race.js").Race,map:import("../orienteering/Map.js").default,onClose:()=>void}} props */
export function OwnRoute({ race, map, onClose }) {
  const ref = useRef(/** @type {HTMLCanvasElement|null} */ (null));
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const paper = /** @type {CanvasRenderingContext2D} */ (map.paperTexture.getContext());
    ctx.drawImage(paper.canvas, 0, 0, canvas.width, canvas.height);
    drawRoute(ctx, canvas.width, race.route, race.lastPosition);
    return () => {
      canvas.width = canvas.height = 0;
    };
  }, [race, map]);
  return (
    <Dialog
      id="route-map"
      title="Kuljettu reitti"
      onClose={onClose}
      back="TAKAISIN ALKUVALIKKOON"
    >
      <p>
        <span>Oma reitti</span>
        <strong>{race.state === GameState.RETIRED ? "Keskeytyskohta" : "Maali"}</strong>
      </p>
      <canvas
        ref={ref}
        width={2048}
        height={2048}
        aria-label="Suunnistuskartta ja kuljettu reitti"
      />
    </Dialog>
  );
}
