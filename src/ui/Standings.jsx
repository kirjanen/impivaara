import { useEffect, useState } from "react";
import { Dialog } from "./Dialog.jsx";
import { SortableTable } from "./SortableTable.jsx";
import { Tabs } from "./Tabs.jsx";
import { api } from "./Courses.js";
import { formatTime } from "./format.js";
import { SavedRoute } from "./Routes.jsx";

/** @typedef {{attemptId:number,rank:number,username:string,elapsed:number,distance:number,ascent:number|null,medal:number|null,pioneer:number,lowest:number,shortest:number}} Result */
/** @typedef {{leg:number,finish:number,username:string,status:string,legRank:number,overallRank:number,legTime:number,elapsed:number,distance:number}} Split */
/** @typedef {{id:number,username:string,gold:number,silver:number,bronze:number,stars:number,starts:number}} Player */
/** @template T @param {string} path @param {T} initial @param {string} loading @param {string} failure */
function useData(path, initial, loading, failure) {
  const [data, setData] = useState(initial);
  const [status, setStatus] = useState(loading);
  useEffect(() => {
    let live = true;
    api(path).then(
      (value) => {
        if (live) {
          setData(value);
          setStatus("");
        }
      },
      () => {
        if (live) setStatus(failure);
      },
    );
    return () => {
      live = false;
    };
  }, [path, failure]);
  return { data, status };
}
const icons = ["🥇", "🥈", "🥉", "⭐"];
const labels = ["Kulta", "Hopea", "Pronssi", "Tähdet"];
/** @param {{onClose:()=>void}} props */
export function Achievements({ onClose }) {
  const { data, status } = useData(
    "achievements",
    { playerId: 0, players: /** @type {Player[]} */ ([]) },
    "Haetaan saavutuksia…",
    "Saavutuksia ei saatu palvelimelta.",
  );
  const rows = data.players.map((p) => {
    const values = [p.username, p.gold, p.silver, p.bronze, p.stars, p.starts];
    return {
      id: p.id,
      cells: values,
      values,
      className: p.id === data.playerId ? "me" : "",
    };
  });
  const mine = rows.find((row) => row.id === data.playerId);
  return (
    <Dialog id="awards" title="Saavutukset" onClose={onClose} back="SULJE">
      <p role="status">{status}</p>
      <div id="my-awards">
        {mine &&
          labels.map((label, i) => (
            <div key={label}>
              {icons[i]} {label}
              <strong>{mine.values[i + 1]}</strong>
            </div>
          ))}
      </div>
      <h3>Pelaajavertailu</h3>
      <div className="standing-scroll">
        <SortableTable
          headers={["Pelaaja", ...icons, "Startit"]}
          labels={["", ...labels]}
          rows={rows}
          largestFirst={[1, 2, 3, 4, 5]}
        />
      </div>
    </Dialog>
  );
}
/** @param {{result:Result}} props */
function Badges({ result: r }) {
  const awards = [];
  if (r.medal) awards.push([icons[r.medal - 1], labels[r.medal - 1]]);
  if (r.pioneer) awards.push(["⭐", "Ensimmäisenä maaliin"]);
  if (r.lowest) awards.push(["⭐", "Vähiten nousua"]);
  if (r.shortest) awards.push(["⭐", "Lyhin matka"]);
  return (
    <>
      {awards.map(([icon, title]) => (
        <span key={title} title={title} aria-label={title} role="img">
          {icon}
        </span>
      ))}
    </>
  );
}
/** @param {{splits?:Split[]}} props */
function SplitTimes({ splits }) {
  if (!splits?.length)
    return (
      <p id="leg-status" role="status">
        {splits
          ? "Tähän kisaan ei ole tallennettu rastiväliaikoja."
          : "Palvelin ei tue vielä rastiväliaikoja. Käynnistä päivitetty palvelin uudelleen."}
      </p>
    );
  const rows = splits.map((s) => ({
    id: s.username,
    group: (s.leg === 1 ? "K" : s.leg - 1) + "–" + (s.finish ? "M" : s.leg),
    className: s.legRank === 1 ? "fastest" : "",
    values: [s.legRank, s.username, s.legTime, s.distance, s.elapsed, s.overallRank],
    cells: [
      s.legRank + ".",
      s.username + (s.status === "retired" ? " (kesk.)" : ""),
      formatTime(s.legTime),
      Math.round(s.distance) + " m",
      formatTime(s.elapsed),
      s.overallRank + ".",
    ],
  }));
  return (
    <>
      <p className="course-note">
        Sija määräytyy rastivälin ajan mukaan. Kokonaissija perustuu aikaan lähdöstä.
      </p>
      <div className="standing-scroll">
        <SortableTable
          headers={[
            "Sija",
            "Nimi",
            "Rastivälin aika",
            "Matka",
            "Väliaika",
            "Kokonaissija",
          ]}
          rows={rows}
        />
      </div>
    </>
  );
}
/** @param {{course:import("./Courses.js").CourseEntry,onClose:()=>void}} props */
export function Standings({ course, onClose }) {
  const { data, status } = useData(
    "courses/" + course.id + "/results",
    /** @type {{results:Result[],splits?:Split[],canViewRoutes?:boolean}} */ ({
      results: [],
    }),
    "Haetaan tuloksia…",
    "Tuloksia ei saatu palvelimelta.",
  );
  const [route, setRoute] = useState(/** @type {Result|null} */ (null));
  const rows = data.results.map((r) => ({
    id: r.attemptId,
    values: [
      r.rank,
      r.username,
      r.elapsed,
      r.distance,
      r.ascent,
      (r.medal ? 4 - r.medal : 0) * 4 + r.pioneer + r.lowest + r.shortest,
    ],
    cells: [
      r.rank + ".",
      r.username,
      formatTime(r.elapsed),
      Math.round(r.distance) + " m",
      r.ascent == null ? "-" : r.ascent.toFixed(1).replace(".", ",") + " m",
      <Badges result={r} />,
      data.canViewRoutes ? (
        <button aria-label={"Reitti · " + r.username} onClick={() => setRoute(r)}>
          Reitti
        </button>
      ) : (
        "-"
      ),
    ],
  }));
  const finishers = (
    <>
      {!status && !data.canViewRoutes && (
        <p className="course-note">
          Reitit avautuvat oman maaliintulon tai keskeytyksen jälkeen tai kisan
          sulkeuduttua.
        </p>
      )}
      {!rows.length && <p role="status">{status || "Ei vielä tuloksia."}</p>}
      <div className="standing-scroll">
        <SortableTable
          headers={["Sija", "Nimi", "Aika", "Matka", "Nousu", "Palkinnot", "Reitti"]}
          rows={rows}
          largestFirst={[5]}
          actions
        />
      </div>
    </>
  );
  return (
    <>
      <Dialog
        id="standings"
        title={"Kisa · " + course.name}
        onClose={onClose}
        back="TAKAISIN"
      >
        <Tabs
          label="Kisan tulokset"
          tabs={[
            {
              id: "results-tab",
              panel: "finishers",
              label: "Tulokset",
              content: finishers,
            },
            {
              id: "compare-legs",
              panel: "legs",
              label: "Rastivälit",
              content: status ? (
                <p role="status">{status}</p>
              ) : (
                <SplitTimes splits={data.splits} />
              ),
            },
          ]}
        />
      </Dialog>
      {route && (
        <SavedRoute
          id={route.attemptId}
          title={route.username + " · " + course.name}
          onClose={() => setRoute(null)}
        />
      )}
    </>
  );
}
