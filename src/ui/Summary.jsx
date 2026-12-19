import { useState, useEffect } from "react";
import { Dialog } from "./Dialog.jsx";
import { SortableTable } from "./SortableTable.jsx";
import { GameState } from "../orienteering/RaceClock.js";
import { formatTime, formatPace } from "./ClockDisplay.js";
import "./results.css";

/** @param {number} time @param {number} metres */
function pace(time, metres) {
  return time > 0 && metres > 0 ? Math.round(time / metres) : null;
}
/** @param {number} time @param {number} metres */
function average(time, metres) {
  const seconds = pace(time, metres);
  return seconds === null ? "—" : formatPace(seconds) + " min/km";
}
/** @param {number} id @param {string} label @param {number} time @param {number|null} elapsed @param {number} distance @param {number|null} line */
function row(id, label, time, elapsed, distance, line) {
  const speed = line ? pace(time, line) : null;
  return {
    id,
    values: [id, time, elapsed, line ? time / line : null, distance, line],
    cells: [
      label,
      formatTime(time),
      formatTime(elapsed),
      formatPace(speed),
      Math.round(distance),
      line === null ? "—" : Math.round(line),
    ],
  };
}
/** @typedef {{label:string,href?:string,save?:Promise<boolean>}} RunInfo */
/** @param {{race:import("../orienteering/Race.js").Race,onClose:()=>void,info?:RunInfo}} props */
export function Summary({ race, onClose, info }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    info?.save?.then((ok) => {
      if (live) setFailed(!ok);
    });
    return () => {
      live = false;
    };
  }, [info]);
  const retired = race.state === GameState.RETIRED;
  const rows = race.splits.map((s) => {
    const i = s.control;
    return row(
      i,
      (i === 1 ? "K" : i - 1) + "–" + (!retired && i === race.splits.length ? "M" : i),
      s.legTime,
      s.elapsed,
      s.distance,
      s.line,
    );
  });
  const distance = race.splits.reduce(
    (sum, s) => sum + s.distance,
    retired ? race.distance : 0,
  );
  const line = race.splits.reduce((sum, s) => sum + s.line, 0);
  if (retired)
    rows.push(
      row(
        rows.length + 1,
        (rows.length || "K") + "–keskeytys",
        race.currentTime ?? 0,
        race.elapsed,
        race.distance,
        null,
      ),
    );
  const stats = [
    ["Kokonaisaika", formatTime(race.elapsed)],
    ["Keskivauhti reitillä", average(race.elapsed, distance)],
    retired
      ? ["Leimatut rastit", race.splits.length + " / " + (race.controls.length - 2)]
      : ["Keskivauhti radalla", average(race.elapsed, line)],
    ["Kuljettu matka", Math.round(distance) + " m"],
    [retired ? "Valmiiden välien pituus" : "Radan pituus", Math.round(line) + " m"],
    retired
      ? ["Kesken olevan välin matka", Math.round(race.distance) + " m"]
      : ["Matkaero", Math.round(distance - line) + " m"],
  ];
  return (
    <Dialog
      id="results"
      label={retired ? "Impivaara · Keskeytetty" : "Impivaara · Maalissa"}
      title={retired ? "Suoritus keskeytyshetkellä" : "Koko suoritus"}
      back="NÄYTÄ REITTI"
      onClose={onClose}
    >
      <dl id="race-summary">
        {stats.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>Rastivälit</h3>
      <div className="result-scroll">
        <SortableTable
          headers={[
            "Väli",
            "Rastivälin aika",
            "Väliaika",
            "Keskinopeus\nmin/km",
            "Kuljettu\nm",
            "Viiva\nm",
          ]}
          rows={rows}
          rowHeading
          footer={row(0, "Yhteensä", race.elapsed, null, distance, retired ? null : line)}
        />
      </div>
      <p>
        Taulukon keskinopeus lasketaan ajan ja viivan pituuden perusteella. Viiva on
        rastien välinen suora matka kartalla.
      </p>
      {info?.href ? (
        <a id="course-link" href={info.href}>
          {info.label}
        </a>
      ) : (
        info && (
          <p id="attempt-info">
            {info.label}
            {failed && " · Lopetuksen vahvistus epäonnistui."}
          </p>
        )
      )}
    </Dialog>
  );
}
