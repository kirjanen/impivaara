import { AdvancedDynamicTexture } from "@babylonjs/gui/2D";
import FpsDisplay from "./FpsDisplay.js";
import PositionDisplay from "./PositionDisplay.js";
import LoadingDisplay from "./LoadingDisplay.js";
import ClockDisplay from "./ClockDisplay.js";
import { GameState } from "../orienteering/RaceClock.js";
export default class Hud {
  /** @param {import("../orienteering/Race.js").Race} race */
  constructor(race) {
    this.fpsDisplay = new FpsDisplay();
    this.posDisplay = new PositionDisplay();
    this.loadingDisplay = new LoadingDisplay();
    this.clockDisplay = new ClockDisplay();

    this.startSignal = document.createElement("output");
    this.startSignal.id = "start-signal";
    this.startSignal.hidden = true;
    document.body.append(this.startSignal);
    this.retire = document.createElement("button");
    this.retire.id = "retire";
    this.retire.textContent = "Keskeytä";
    this.controls = document.createElement("div");
    this.controls.id = "race-controls";
    this.controls.hidden = true;
    const speeds = document.createElement("div");
    speeds.setAttribute("role", "group");
    speeds.setAttribute("aria-label", "Pelinopeus");
    const buttons = [1, 2].map((speed) => {
      const button = document.createElement("button");
      button.textContent = speed + "X";
      button.setAttribute("aria-pressed", String(speed === race.speed));
      // Keep held movement keys active when switching speed with the mouse.
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", () => {
        if (race.state !== GameState.RUNNING) return;
        race.setSpeed(speed);
        document.getElementById("renderCanvas")?.focus({ preventScroll: true });
        for (const other of buttons)
          other.setAttribute("aria-pressed", String(other === button));
      });
      return button;
    });
    speeds.append(...buttons);
    this.controls.append(speeds, this.retire);
    document.body.append(this.controls);

    // Näytöt
    const advancedTexture = AdvancedDynamicTexture.CreateFullscreenUI("myUI");
    advancedTexture.addControl(this.fpsDisplay.getControl());
    advancedTexture.addControl(this.posDisplay.getControl());
    advancedTexture.addControl(this.loadingDisplay.getControl());
  }
  /**
   * @param {import("@babylonjs/core").Engine} engine
   * @param {import("@babylonjs/core").Vector3} position
   * @param {import("../orienteering/Race.js").Race} race
   * @param {number|null} pace
   * @param {number} bpm
   */
  update(engine, position, race, pace, bpm) {
    this.fpsDisplay.updateFps(engine);
    this.posDisplay.updatePos(position.x, position.y, position.z);
    const starting =
      race.state === GameState.COUNTDOWN ||
      (race.state === GameState.RUNNING && !race.previous);
    this.loadingDisplay.setText(starting ? "" : race.message);
    const signal = starting ? race.message : "";
    if (this.startSignal.textContent !== signal) {
      this.startSignal.textContent = signal;
      this.startSignal.hidden = !signal;
    }
    if (
      [GameState.RUNNING, GameState.PAUSED, GameState.FINISHED].some(
        (state) => state === race.state,
      )
    )
      this.clockDisplay.update(race, race.state === GameState.RUNNING ? pace : null, bpm);
  }
}
