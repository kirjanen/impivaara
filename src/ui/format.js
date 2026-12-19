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
