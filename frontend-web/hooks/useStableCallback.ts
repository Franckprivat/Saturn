import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Fonction à identité stable qui appelle toujours la dernière version de `fn`.
 * Sert à passer des callbacks aux éléments mémoïsés d'une longue liste (messages)
 * sans les faire tous se redessiner à chaque rendu de la page.
 */
export function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  useLayoutEffect(() => { ref.current = fn; });
  return useCallback((...args: A) => ref.current(...args), []);
}
