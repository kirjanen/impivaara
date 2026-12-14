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

    // Näytöt
    const advancedTexture = AdvancedDynamicTexture.CreateFullscreenUI("myUI");
    advancedTexture.addControl(this.fpsDisplay.getControl());
    advancedTexture.addControl(this.posDisplay.getControl());
    advancedTexture.addControl(this.loadingDisplay.getControl());
    advancedTexture.addControl(this.clockDisplay.getControl());
  }
  /**
   * @param {import("@babylonjs/core").Engine} engine
   * @param {import("@babylonjs/core").Vector3} position
   * @param {import("../orienteering/RaceClock.js").RaceClock} race
   */
  update(engine, position, race) {
    this.fpsDisplay.updateFps(engine);
    this.posDisplay.updatePos(position.x, position.y, position.z);
    this.loadingDisplay.setText(race.message);
    if (
      [GameState.RUNNING, GameState.PAUSED, GameState.FINISHED].some(
        (state) => state === race.state,
      )
    )
      this.clockDisplay.updateTime(race.elapsed);
  }
}
