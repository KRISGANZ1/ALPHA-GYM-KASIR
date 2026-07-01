import { ui } from '../utils.js';

export function initRealtime() {
  const tick = () => ui.updateRealtimeClock();
  tick();
  setInterval(tick, 1000);
}

