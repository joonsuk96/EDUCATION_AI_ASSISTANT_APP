import * as SQLite from 'expo-sqlite';
import { emptyState, parseState, type State } from '@/domain/model';

let db: Promise<SQLite.SQLiteDatabase> | undefined;
async function database() {
  if (!db)
    db = (async () => {
      const value = await SQLite.openDatabaseAsync('academy-mate.db');
      await value.execAsync(
        'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id=1), payload TEXT NOT NULL);',
      );
      return value;
    })().catch((error) => {
      db = undefined;
      throw error;
    });
  return db;
}
export async function loadState(): Promise<State> {
  const row = await (
    await database()
  ).getFirstAsync<{ payload: string }>(
    'SELECT payload FROM app_state WHERE id=1',
  );
  return row ? parseState(JSON.parse(row.payload)) : emptyState();
}
export async function saveState(state: State) {
  const db = await database();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync(
      'INSERT INTO app_state(id,payload) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload',
      JSON.stringify(state),
    );
  });
}
