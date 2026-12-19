import { Fragment, useState } from "react";
const names = new Intl.Collator("fi", { numeric: true, sensitivity: "base" });
/** @typedef {{id:string|number, cells:React.ReactNode[], values:(string|number|null)[], className?:string,group?:string}} TableRow */
/** @param {{headers:string[],rows:TableRow[],largestFirst?:number[],labels?:string[],footer?:TableRow,rowHeading?:boolean,actions?:boolean}} props */
export function SortableTable({
  headers,
  rows,
  largestFirst = [],
  labels = [],
  footer,
  rowHeading = false,
  actions = false,
}) {
  const [sort, setSort] = useState({ column: -1, desc: false });
  const { column, desc } = sort;
  /** @type {Map<string,TableRow[]>} */
  const groups = new Map();
  for (const row of rows) {
    const key = row.group ?? "";
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  /** @param {TableRow} a @param {TableRow} b */
  function compare(a, b) {
    const x = a.values[column],
      y = b.values[column];
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    const delta =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : names.compare(String(x), String(y));
    return desc ? -delta : delta;
  }
  /** @param {TableRow} row */
  function renderRow(row) {
    return (
      <tr key={row.id} className={row.className}>
        {row.cells.map((cell, i) =>
          rowHeading && i === 0 ? (
            <th key={i} scope="row">
              {cell}
            </th>
          ) : (
            <td key={i}>{cell}</td>
          ),
        )}
      </tr>
    );
  }
  return (
    <table>
      <thead>
        <tr>
          {headers.map((header, i) => {
            const label = labels[i] || header.replace("\n", " ");
            return (
              <th
                key={i}
                scope="col"
                aria-sort={i === column ? (desc ? "descending" : "ascending") : undefined}
              >
                {actions && i === headers.length - 1 ? (
                  header
                ) : (
                  <button
                    type="button"
                    aria-label={label}
                    title={"Lajittele · " + label}
                    onClick={() =>
                      setSort({
                        column: i,
                        desc: column === i ? !desc : largestFirst.includes(i),
                      })
                    }
                  >
                    {header.split("\n").map((line, j) => (
                      <Fragment key={j}>
                        {j > 0 && <br />}
                        {line}
                      </Fragment>
                    ))}
                  </button>
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {Array.from(groups).map(([label, group]) => (
          <Fragment key={label}>
            {label && (
              <tr>
                <th colSpan={headers.length}>{label}</th>
              </tr>
            )}
            {(column < 0 ? group : group.sort(compare)).map(renderRow)}
          </Fragment>
        ))}
      </tbody>
      {footer && <tfoot>{renderRow(footer)}</tfoot>}
    </table>
  );
}
