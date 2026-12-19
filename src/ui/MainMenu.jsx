const params = new URLSearchParams(location.search);
const linked = ["mapSeed", "courseSeed", "generatorVersion"].some((key) =>
  params.has(key),
)
  ? "Kartta " +
    (params.get("mapSeed") ?? "satunnainen") +
    " · Rata " +
    (params.get("courseSeed") ?? "satunnainen")
  : "";

/** @typedef {{user:string|null,ready:boolean,notice:string,busy:boolean,status:string}} MenuState */
/** @param {MenuState & {onPractice:()=>void,onCourses:()=>void,onAwards:()=>void,onHelp:()=>void,onAccount:()=>void}} props */
export default function MainMenu({
  user,
  ready,
  notice,
  busy,
  status,
  onPractice,
  onCourses,
  onAwards,
  onHelp,
  onAccount,
}) {
  return (
    <>
      <div className="label">
        <svg viewBox="0 0 32 32">
          <path d="M16 2 30 27H2Z" />
        </svg>
        Yösuunnistus
      </div>
      <h1>Impivaara</h1>
      <div className="actions">
        <button id="start" autoFocus onClick={onPractice} disabled={busy}>
          HARJOITUS{" "}
          <svg viewBox="0 0 24 24">
            <path d="M3 12h17m-7-7 7 7-7 7" />
          </svg>
        </button>
        <button id="courses" disabled={!user || busy} onClick={onCourses}>
          <svg viewBox="0 0 24 24">
            <circle cx="18" cy="6" r="4" />
            <path d="M2 21l4-7 4 7zM8 16l7-7" />
          </svg>
          KISAT <small hidden={!!user}>Kirjaudu ensin</small>
        </button>
        <button id="achievements" disabled={!user || busy} onClick={onAwards}>
          <svg viewBox="0 0 24 24">
            <path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />
          </svg>
          SAAVUTUKSET <small hidden={!!user}>Kirjaudu ensin</small>
        </button>
        <button id="help" onClick={onHelp} disabled={busy}>
          <svg viewBox="0 0 24 24">
            <path d="m2 5 7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16m6-14v16" />
          </svg>
          OHJEET
        </button>
        <button id="account" disabled={!ready || busy} onClick={onAccount}>
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="7" r="4" />
            <path d="M4 21a8 7 0 0 1 16 0" />
          </svg>
          <span id="account-action">{user ? "KIRJAUDU ULOS" : "KIRJAUDU"}</span>
          <small id="account-name" title={user ?? undefined}>
            {user ?? notice}
          </small>
        </button>
      </div>
      <div id="linked-course" hidden={!linked}>
        <span>{linked}</span> <a href={location.pathname}>Arvo uusi rata</a>
      </div>
      <div role="status" id="status">
        {status}
      </div>
    </>
  );
}
