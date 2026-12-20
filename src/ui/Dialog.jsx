import { useLayoutEffect, useRef } from "react";

/** @param {{id:string,title:string,onClose:()=>void,children:React.ReactNode,back?:string,locked?:boolean,label?:string}} props */
export function Dialog({ id, title, onClose, children, back, locked = false, label }) {
  const ref = useRef(/** @type {HTMLDialogElement|null} */ (null));
  useLayoutEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      id={id}
      ref={ref}
      aria-labelledby={id + "-title"}
      onCancel={(event) => {
        if (locked) event.preventDefault();
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {label && <div className="label">{label}</div>}
      <h2 id={id + "-title"}>{title}</h2>
      {children}
      {back && (
        <form method="dialog">
          <button disabled={locked}>{back}</button>
        </form>
      )}
    </dialog>
  );
}
