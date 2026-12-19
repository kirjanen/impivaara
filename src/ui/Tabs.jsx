import { useState, useRef } from "react";
/** @param {{tabs:{id:string,panel:string,label:string,content:React.ReactNode}[],label:string}} props */
export function Tabs({ tabs, label }) {
  const [active, setActive] = useState(0);
  const bar = useRef(/** @type {HTMLDivElement|null} */ (null));
  /** @param {React.KeyboardEvent} event */
  function navigate(event) {
    const n = tabs.length;
    const next = {
      ArrowLeft: (active + n - 1) % n,
      ArrowRight: (active + 1) % n,
      Home: 0,
      End: n - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    bar.current?.querySelectorAll("button")[next].focus();
  }
  return (
    <>
      <div role="tablist" aria-label={label} ref={bar} onKeyDown={navigate}>
        {tabs.map(({ id, panel, label }, i) => (
          <button
            key={id}
            id={id}
            role="tab"
            aria-selected={i === active}
            tabIndex={i === active ? 0 : -1}
            aria-controls={panel}
            onClick={() => setActive(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {tabs.map(({ id, panel, content }, i) => (
        <div
          key={panel}
          role="tabpanel"
          id={panel}
          tabIndex={0}
          aria-labelledby={id}
          hidden={i !== active}
        >
          {content}
        </div>
      ))}
    </>
  );
}
