import { emptyState, parseState, type State } from '@/domain/model';
export async function loadState(): Promise<State> {
  const value = localStorage.getItem('academy-mate-v1');
  return value ? parseState(JSON.parse(value)) : emptyState();
}
export async function saveState(state: State) {
  localStorage.setItem('academy-mate-v1', JSON.stringify(state));
}
