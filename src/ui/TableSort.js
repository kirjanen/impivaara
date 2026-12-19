const names = new Intl.Collator("fi", { numeric: true, sensitivity: "base" });
/** @typedef {number|string|null} Key */
/** @type {WeakMap<HTMLTableRowElement,Key[]>} */
const keys = new WeakMap();

/** Store raw numbers separately from rounded values, units and formatted times.
 * @param {HTMLTableRowElement} row @param {Key[]} values */
export function sortKeys(row, values) {
  keys.set(row, values);
}

/** @param {HTMLTableSectionElement} body @param {number[]} [largestFirst] */
export function sortable(body, largestFirst = []) {
  const headers = body.closest("table")?.tHead?.rows[0].cells;
  if (!headers) return;
  for (const [index, header] of Array.from(headers).entries()) {
    if (header.hasAttribute("data-no-sort")) continue;
    header.removeAttribute("aria-sort");
    let button = header.querySelector("button");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.append(...header.childNodes);
      const label = header.getAttribute("aria-label") ?? button.innerText;
      button.setAttribute("aria-label", label);
      button.title = "Lajittele · " + label;
      header.append(button);
    }
    button.onclick = () => {
      const order = header.getAttribute("aria-sort");
      const descending = order ? order === "ascending" : largestFirst.includes(index);
      for (const other of headers) other.removeAttribute("aria-sort");
      header.setAttribute("aria-sort", descending ? "descending" : "ascending");
      // Rows without keys are leg headings. Keep each group under its heading.
      const fragment = document.createDocumentFragment();
      /** @type {HTMLTableRowElement[]} */
      const group = [];
      function flush() {
        group.sort((a, b) => {
          const x = keys.get(a)?.[index],
            y = keys.get(b)?.[index];
          if (x == null || y == null) return Number(x == null) - Number(y == null);
          const diff =
            typeof x === "number" && typeof y === "number"
              ? x - y
              : names.compare(String(x), String(y));
          return descending ? -diff : diff;
        });
        fragment.append(...group);
        group.length = 0;
      }
      for (const row of Array.from(body.rows)) {
        if (keys.has(row)) group.push(row);
        else {
          flush();
          fragment.append(row);
        }
      }
      flush();
      body.append(fragment);
    };
  }
}
