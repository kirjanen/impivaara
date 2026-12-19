import { useEffect, useState } from "react";
import MainMenu from "./MainMenu.jsx";
import { request, AccountError } from "./Account.js";
import { Dialog } from "./Dialog.jsx";
import { Competitions } from "./Competitions.jsx";
import { Achievements } from "./Standings.jsx";

/** @param {{onClose:()=>void,onUser:(name:string|null)=>void}} props */
function Login({ onClose, onUser }) {
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const title = register ? "Luo tunnus" : "Kirjaudu";
  /** @param {React.FormEvent<HTMLFormElement>} event */
  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const password = form.querySelector("input[type=password]");
    const data = new FormData(form);
    setPending(true);
    setError("");
    try {
      onUser(
        await request(
          register ? "auth/register" : "auth/login",
          Object.fromEntries(data),
        ),
      );
      onClose();
    } catch (e) {
      setError(
        e instanceof AccountError
          ? e.message
          : "Yhteys palvelimeen epäonnistui. Yritä uudelleen.",
      );
      if (password instanceof HTMLInputElement) {
        password.value = "";
        password.focus();
      }
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog id="auth" title={title} onClose={onClose} locked={pending}>
      <form id="auth-form" onSubmit={submit}>
        <label htmlFor="username">Nimimerkki</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          required
          maxLength={48}
          aria-describedby="name-hint"
        />
        <div id="name-hint" hidden={!register}>
          3–24 merkkiä. Käytä kirjaimia, numeroita, yhdysmerkkiä tai alaviivaa.
        </div>
        <label htmlFor="password">Salasana</label>
        <input
          key={String(register)}
          id="password"
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          minLength={register ? 15 : 1}
          maxLength={128}
          required
          aria-describedby="password-hint"
        />
        <div id="password-hint" hidden={!register}>
          15–128 merkkiä. Voit käyttää pitkää salalausetta.
        </div>
        <div id="auth-error" role="alert">
          {error}
        </div>
        <button type="submit" id="auth-submit" disabled={pending}>
          {title.toUpperCase()}
        </button>
      </form>
      <div className="auth-links">
        <button
          id="auth-switch"
          disabled={pending}
          onClick={() => {
            setRegister(!register);
            setError("");
            document.getElementById("username")?.focus();
          }}
        >
          {register ? "Kirjaudu" : "Luo tunnus"}
        </button>
        <button id="auth-cancel" disabled={pending} onClick={onClose}>
          Peruuta
        </button>
      </div>
    </Dialog>
  );
}

/** @param {{launch:(course?:import("./Courses.js").CourseEntry)=>void,onHelp:()=>void,busy:boolean,status:string}} props */
export default function App({ launch, onHelp, busy, status }) {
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
    <>
      <MainMenu
        user={user}
        ready={ready}
        busy={busy}
        notice={notice}
        status={status || message}
        onPractice={() => launch()}
        onHelp={onHelp}
        onCourses={() => setPanel("courses")}
        onAwards={() => setPanel("awards")}
        onAccount={account}
      />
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
    </>
  );
}
