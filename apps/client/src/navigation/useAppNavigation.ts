import { useCallback, useEffect, useState } from 'react';
import type { Screen } from '../ui/store.js';
import { parseAppRoute, sceneHashes, screenHash, type AppScene } from './routes.js';

/** Single transition owner for push/replace, hash links and browser back/forward. */
export function useAppNavigation(navigate: (screen: Screen) => void) {
  const [route, setRoute] = useState(() => parseAppRoute(location.hash));
  const sync = useCallback(() => {
    const next = parseAppRoute(location.hash);
    setRoute(next);
    if (next.screen) navigate(next.screen);
  }, [navigate]);
  useEffect(() => {
    // Restore legacy shell deep links on initial mount as well as subsequent navigation.
    const initial = parseAppRoute(location.hash);
    if (initial.screen) navigate(initial.screen);
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [sync, navigate]);
  const transition = (hash: string, replace: boolean, screen?: Screen) => {
    const url = `${location.pathname}${location.search}${hash}`;
    if (replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
    const next = parseAppRoute(hash);
    setRoute(next);
    const destination = screen ?? next.screen;
    if (destination) navigate(destination);
  };
  return {
    route,
    openScene: (scene: AppScene, replace = false) => transition(sceneHashes[scene], replace),
    openScreen: (screen: Screen) => {
      transition(screenHash(screen), true, screen);
    },
  };
}
