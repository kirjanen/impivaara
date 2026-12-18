import { GameState } from "../orienteering/RaceClock.js";
import "./clock.css";

/** @param {number|null} time Milliseconds since the start of the race or leg. */
export function formatTime(time) {
  if (time === null) return "—";
  const hundredths = Math.floor(time / 10);
  const minutes = Math.floor(hundredths / 6000);
  const seconds = Math.floor(hundredths / 100) % 60;
  return pad(minutes) + ":" + pad(seconds) + "." + pad(hundredths % 100);
}
/** @param {number} n */
function pad(n) {
  return String(n).padStart(2, "0");
}
/** @param {number|null} seconds */
export function formatPace(seconds) {
  return seconds === null ? "—" : Math.floor(seconds / 60) + ":" + pad(seconds % 60);
}
/** @param {string} title */
function column(title) {
  const cell = document.createElement("div");
  const label = document.createElement("span");
  label.textContent = title;
  const value = document.createElement("strong");
  cell.append(label, value);
  return { cell, label, value };
}
export default class ClockDisplay {
  constructor() {
    this.panel = document.createElement("aside");
    this.panel.id = "race-times";
    this.panel.setAttribute("aria-label", "Ajanotto");
    this.panel.hidden = true;
    this.punchUntil = 0;
    this.shownSplits = -1;
    this.shownTime = -1;
    this.total = column("Kokonaisaika");
    this.current = column("Nykyinen väli");
    this.heart = column("SYKE");
    this.pace = column("min/km");
    this.panel.append(
      this.total.cell,
      this.current.cell,
      this.heart.cell,
      this.pace.cell,
    );
    this.punch = document.createElement("output");
    this.punch.hidden = true;
    this.panel.append(this.punch);
    document.body.append(this.panel);
  }
  /** @param {import("../orienteering/Race.js").Race} race
   * @param {number|null} pace
   * @param {number} bpm */
  update(race, pace, bpm) {
    const reading = formatPace(pace);
    if (this.pace.value.textContent !== reading) this.pace.value.textContent = reading;
    const pulse = Math.round(bpm);
    if (this.heart.value.textContent !== String(pulse)) {
      this.heart.value.textContent = String(pulse);
      this.heart.value.style.color =
        pulse < 150
          ? "#82ed99"
          : pulse < 170
            ? "#ffe064"
            : pulse < 185
              ? "#ff9d47"
              : "#ff6060";
    }
    const tick = Math.floor(race.elapsed / 10);
    if (this.shownTime === tick && this.shownSplits === race.splits.length) return;
    this.shownTime = tick;
    this.total.value.textContent = formatTime(race.elapsed);
    this.current.value.textContent = formatTime(race.currentTime);
    if (!this.punch.hidden && performance.now() >= this.punchUntil)
      this.punch.hidden = true;
    if (this.shownSplits === race.splits.length) return;
    this.shownSplits = race.splits.length;
    this.panel.hidden = false;
    const finished = race.state === GameState.FINISHED;
    const last = race.controls.length - 1;
    /** @param {number} i */
    const point = (i) => (i === 0 ? "K" : i === last ? "M" : String(i));
    /** @param {number} i */
    const leg = (i) => point(i - 1) + "–" + point(i);

    this.current.label.textContent = finished
      ? "Maalissa"
      : "Väli " + leg(race.legIndex + 1);
    const previous = race.previous;
    this.punch.hidden = finished || !previous;
    this.punchUntil = performance.now() + 1500;
    if (previous && !finished)
      this.punch.textContent = "✓ Rasti " + previous.control + " leimattu";
  }
}
