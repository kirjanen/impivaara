import { TextBlock, Control } from "@babylonjs/gui";

export default class ClockDisplay {
  constructor() {
    const text = new TextBlock();
    text.text = "";
    text.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    text.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
    text.color = "#AAA";
    text.fontSize = 32;
    this.text = text;
  }

  getControl() {
    return this.text;
  }

  /**
   * @param {number} num
   */
  pad(num) {
    return num < 10 ? `0${num}` : `${num}`;
  }

  /**
   * @param {number} time Elapsed race time in milliseconds.
   */
  updateTime(time) {
    const t = time / 1000;
    const csec = Math.floor((time % 1000) / 10);
    const sec = Math.floor(t % 60);
    const min = Math.floor(t / 60);
    this.text.text = `${this.pad(min)}:${this.pad(sec)}.${this.pad(csec)}`;
  }
}
