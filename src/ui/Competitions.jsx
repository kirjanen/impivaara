import { useEffect, useState } from "react";
import { generatorVersion } from "../seeds.js";
import { api, CourseError } from "./Courses.js";
import { Dialog } from "./Dialog.jsx";
import { Standings } from "./Standings.jsx";
/** @typedef {import("./Courses.js").CourseEntry} Course */
const labels = { started: "Aloitettu", finished: "Maalissa", retired: "Keskeytetty" };
/** @param {Course} entry @param {boolean} today */
function stateLabel(entry, today) {
  if (entry.state === "closed") return "Suljettu";
  if (entry.state === "upcoming") return "Avautuu huomenna";
  if (entry.firstAttempt) return labels[entry.firstAttempt];
  return today ? "Tänään · Avoin" : "Avoin";
}
/** @param {{launch:(entry:Course)=>void,onClose:()=>void}} props */
export function Competitions({ launch, onClose }) {
  const [courses, setCourses] = useState(/** @type {Course[]} */ ([]));
  const [status, setStatus] = useState("Haetaan kisoja…");
  const [confirm, setConfirm] = useState(/** @type {Course|null} */ (null));
  const [selected, setSelected] = useState(/** @type {Course|null} */ (null));
  useEffect(() => {
    if (confirm || selected) return;
    let live = true;
    async function refresh() {
      try {
        const data = await api("daily");
        if (live) {
          setCourses(data.courses);
          setStatus("");
        }
      } catch (e) {
        if (live)
          setStatus(
            e instanceof CourseError ? e.message : "Kisoja ei saatu palvelimelta.",
          );
      }
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [confirm, selected]);
  return (
    <>
      <Dialog id="course-picker" title="Päiväkisat" back="SULJE" onClose={onClose}>
        <p id="course-info" role="status">
          {status}
        </p>
        <div id="course-list">
          {courses.map((c, i) => (
            <div key={c.id} className={"day-row" + (i === 5 ? " today" : "")}>
              <button
                disabled={
                  c.state !== "open" ||
                  !!c.firstAttempt ||
                  c.generatorVersion !== generatorVersion
                }
                onClick={() => setConfirm(c)}
              >
                {c.name}
                <small>{stateLabel(c, i === 5)}</small>
              </button>
              {c.state !== "upcoming" && (
                <button
                  title={"Tulokset " + c.name}
                  aria-label={"Tulokset " + c.name}
                  onClick={() => setSelected(c)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v6m-5 1h10" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </div>
        <p className="course-note">
          Yksi yritys per kisa. Vanhin avoin kisa sulkeutuu keskiyöllä Suomen aikaa. Tule
          maaliin ennen sitä. Pokaalista näet tulokset. Reitit avautuvat oman suorituksen
          jälkeen tai kisan sulkeuduttua.
        </p>
      </Dialog>
      {confirm && (
        <Dialog
          id="confirm-course"
          title={"Kisa · " + confirm.name}
          onClose={() => setConfirm(null)}
          back="PERUUTA"
        >
          <p>
            Aloittaminen käyttää ainoan yrityksesi, vaikka keskeyttäisit tai sulkisit
            selaimen. Maaliin päässeiden ajat, matkat ja reitit näkyvät kirjautuneille
            pelaajille.
          </p>
          <button id="course-start" onClick={() => launch(confirm)}>
            ALOITA KILPAILU
          </button>
        </Dialog>
      )}
      {selected && <Standings course={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
