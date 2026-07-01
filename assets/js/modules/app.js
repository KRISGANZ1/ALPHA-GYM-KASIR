import { storage } from '../storage.js';
import { ui } from '../utils.js';
import { animations } from '../animation.js';

import { routes } from './routes.js';
import { initRealtime } from './realtime.js';

/**
 * Boot app (SPA)
 */
export function appInit() {
  // Theme
  ui.applyThemeFromStorage();

  // Global animation init
  animations.bindGlobalRipple();
  animations.bindKeyboardShortcuts();

  // Init storage seeds
  storage.ensureSeeds();

  // Auth check + route render
  const getPath = () => ui.getRoute().path;
  const render = () => routes.render(getPath());

  window.addEventListener('popstate', () => {
    animations.pageTransition();
    render();
  });

  // Router navigation intercept
  ui.bindNavLinks();

  // First render
  animations.showLoadingScreen(() => {
    initRealtime();
    render();
  });

  // Persist: close to-be-printed modals etc.
  ui.bindGlobalModals();
}


