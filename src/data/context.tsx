import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { emptyState, parseState, type State } from '@/domain/model';
import { loadState, saveState } from './storage';

type Store = {
  state: State;
  ready: boolean;
  error: string;
  retry: () => void;
  commit: (change: (state: State) => State | Promise<State>) => Promise<void>;
  recover: (state: State) => Promise<void>;
};
const Context = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(emptyState),
    [ready, setReady] = useState(false),
    [error, setError] = useState(''),
    [revision, setRevision] = useState(0);
  const current = useRef(state),
    loaded = useRef(false),
    queue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    let active = true;
    loadState()
      .then((s) => {
        if (active) {
          current.current = s;
          loaded.current = true;
          setState(s);
          setReady(true);
          setError('');
        }
      })
      .catch(() => {
        if (active)
          setError(
            '저장된 데이터를 읽지 못했어요. 기존 데이터는 덮어쓰지 않았습니다. 다시 시도하거나 백업을 확인해 주세요.',
          );
      });
    return () => {
      active = false;
    };
  }, [revision]);
  const write = useCallback(
    async (
      change: (state: State) => State | Promise<State>,
      recovery = false,
    ) => {
      const task = queue.current
        .catch(() => {})
        .then(async () => {
          if (!loaded.current && !recovery)
            throw new Error('데이터를 준비하고 있어요.');
          const next = parseState(await change(current.current));
          await saveState(next);
          current.current = next;
          loaded.current = true;
          setState(next);
          setReady(true);
          setError('');
        });
      queue.current = task;
      return task;
    },
    [],
  );
  const commit = useCallback(
    (change: (state: State) => State | Promise<State>) => write(change),
    [write],
  );
  const recover = useCallback(
    (value: State) => write(() => value, true),
    [write],
  );
  return (
    <Context.Provider
      value={{
        state,
        ready,
        error,
        retry: () => setRevision((x) => x + 1),
        commit,
        recover,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useStore() {
  const value = useContext(Context);
  if (!value) throw new Error('StoreProvider missing');
  return value;
}
