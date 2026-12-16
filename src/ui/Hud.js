import { AdvancedDynamicTexture } from "@babylonjs/gui/2D";
import FpsDisplay from "./FpsDisplay.js";
import PositionDisplay from "./PositionDisplay.js";
import LoadingDisplay from "./LoadingDisplay.js";
import ClockDisplay from "./ClockDisplay.js";
import { GameState } from "../orienteering/RaceClock.js";
export default class Hud {
  constructor() {
    this.fpsDisplay = new FpsDisplay();
    this.posDisplay = new PositionDisplay();
    this.loadingDisplay = new LoadingDisplay();
    this.clockDisplay = new ClockDisplay();

    this.retire = document.createElement("button");
    this.retire.id = "retire";
    this.retire.textContent = "Keskeytä";
    this.retire.hidden = true;
    document.body.append(this.retire);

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
   */
  update(engine, position, race, pace) {
    this.fpsDisplay.updateFps(engine);
    this.posDisplay.updatePos(position.x, position.y, position.z);
    this.loadingDisplay.setText(race.message);
    if (
      [GameState.RUNNING, GameState.PAUSED, GameState.FINISHED].some(
        (state) => state === race.state,
      )
    )
      this.clockDisplay.update(race, race.state === GameState.RUNNING ? pace : null);
  }
}
