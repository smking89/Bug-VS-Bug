// Android's Back button, and timers that end with their screen.
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

/** Back does this while the caller is on the screen, instead of leaving the game. The one opened last answers. */
export function useBack(does?: () => void) {
  const act = useRef(does);
  act.current = does;
  const on = !!does;
  useEffect(() => {
    if (!on || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { act.current?.(); return true; });
    return () => sub.remove();
  }, [on]);
}

/** setTimeout for a battle: nothing is heard or shown after the player has left it. */
export function useLater() {
  const waiting = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => { const all = waiting.current; return () => { all.forEach(clearTimeout); all.clear(); }; }, []);
  return useCallback((does: () => void, ms: number) => {
    const id = setTimeout(() => { waiting.current.delete(id); does(); }, ms);
    waiting.current.add(id);
  }, []);
}
