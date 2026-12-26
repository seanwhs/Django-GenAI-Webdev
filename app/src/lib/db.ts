/**
 * IndexedDB helpers for the sandbox adapter. Minimal promise wrapper around
 * the raw IndexedDB API so the adapter stays readable and testable.
 */

export const DB_NAME = "studyforge-sandbox";
export const DB_VERSION = 1;

export interface StoreRow {
  key: IDBValidKey;
  value: unknown;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("notes")) {
        db.createObjectStore("notes", { keyPath: "id", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains("cards")) {
        db.createObjectStore("cards", { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexedDB open failed"));
  });
}

function tx<T>(
  db: IDBDatabase,
  store: string,
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = run(transaction.objectStore(store));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexedDB request failed"));
  });
}

export async function getAll<T>(store: string): Promise<T[]> {
  const db = await openDb();
  try {
    return await tx<T[]>(db, store, "readonly", (s) => s.getAll() as IDBRequest<T[]>);
  } finally {
    db.close();
  }
}

export async function getOne<T>(store: string, id: number): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await tx<T | undefined>(db, store, "readonly", (s) => s.get(id) as IDBRequest<T | undefined>);
  } finally {
    db.close();
  }
}

export async function putRow<T extends object>(store: string, value: T): Promise<T & { id: number }> {
  const db = await openDb();
  try {
    const id = await tx<IDBValidKey>(db, store, "readwrite", (s) => s.put(value));
    return { ...value, id: Number(id) };
  } finally {
    db.close();
  }
}

export async function deleteRow(store: string, id: number): Promise<void> {
  const db = await openDb();
  try {
    await tx<undefined>(db, store, "readwrite", (s) => s.delete(id) as unknown as IDBRequest<undefined>);
  } finally {
    db.close();
  }
}

export async function clearStore(store: string): Promise<void> {
  const db = await openDb();
  try {
    await tx<undefined>(db, store, "readwrite", (s) => s.clear() as unknown as IDBRequest<undefined>);
  } finally {
    db.close();
  }
}
