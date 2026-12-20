import { useEffect, useState, useLayoutEffect, useRef } from "react";
import MainMenu from "./MainMenu.jsx";
import { request } from "./Account.js";
import { Help } from "./Help.jsx";
import { Login } from "./Login.jsx";
import { Privacy } from "./Privacy.jsx";
import { drawLandscape } from "./landscape.js";
import { Competitions } from "./Competitions.jsx";
import { Achievements } from "./Standings.jsx";

/** @param {{launch:(course?:import("./Courses.js").CourseEntry)=>void,busy:boolean,status:string}} props */
export default function App({ launch, busy, status }) {
  const background = useRef(/** @type {HTMLCanvasElement|null} */ (null));
  useLayoutEffect(() => {
    const canvas = background.current;
    if (!canvas) return;
    const redraw = () => drawLandscape(canvas);
    redraw();
    window.addEventListener("resize", redraw);
    return () => window.removeEventListener("resize", redraw);
  }, []);
  const [panel, setPanel] = useState("");
  const [user, setUser] = useState(/** @type {string|null} */ (null));
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("Offline");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (import.meta.env.VITE_API_ENABLED !== "true") return;
    let live = true;
    request("me")
      .then(
        (name) => {
          if (live) {
            setUser(name);
            setNotice("");
          }
        },
        () => {
          if (live) setNotice("Ei yhteyttä");
        },
      )
      .finally(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, []);
  const close = () => setPanel("");
  async function account() {
    setMessage("");
    if (!user) {
      setPanel("auth");
      return;
    }
    setReady(false);
    try {
      await request("auth/logout", {});
      setUser(null);
      setNotice("");
    } catch {
      setMessage("Uloskirjautuminen epäonnistui. Yritä uudelleen.");
    } finally {
      setReady(true);
    }
  }
  return (
    <main id="menu">
      <canvas id="landscape" aria-hidden="true" ref={background} />
      <section id="main-menu" aria-label="Päävalikko">
        <MainMenu
          user={user}
          ready={ready}
          busy={busy}
          notice={notice}
          status={status || message}
          onPractice={() => launch()}
          onHelp={() => setPanel("help")}
          onCourses={() => setPanel("courses")}
          onAwards={() => setPanel("awards")}
          onAccount={account}
        />
        <button
          className="privacy-link"
          disabled={busy}
          onClick={() => setPanel("privacy")}
        >
          {user ? "Omat tiedot ja tietosuoja" : "Tietosuoja ja evästeet"}
        </button>
      </section>
      {panel === "privacy" && (
        <Privacy
          user={user}
          onClose={close}
          onSignedOut={() => {
            setUser(null);
            close();
          }}
          onDeleted={() => {
            setUser(null);
            setMessage("Tunnus ja pelitiedot poistettu.");
            close();
          }}
        />
      )}
      {panel === "help" && <Help onClose={close} />}
      {panel === "auth" && <Login onClose={close} onUser={setUser} />}
      {panel === "courses" && (
        <Competitions
          onClose={close}
          launch={(course) => {
            close();
            launch(course);
          }}
        />
      )}
      {panel === "awards" && <Achievements onClose={close} />}
    </main>
  );
}
