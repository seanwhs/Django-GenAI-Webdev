/**
 * Client-side library for the Dynamic Content Uploader: IndexedDB persistence
 * for user-provided media (books, docs, comics, videos, slides, guides),
 * MIME/size validation, manifest export/import, and safe removal.
 */

export const UPLOAD_DB = "dgw-uploads";
export const MAX_BYTES = 50 * 1024 * 1024; // 50 MB per file

export const ALLOWED_MIME = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/markdown",
  "text/plain",
  "application/json",
  "text/csv",
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/mp4",
  "video/webm",
  "audio/mpeg",
  "audio/wav",
];

export interface UploadRecord {
  id: string;
  name: string;
  mime: string;
  size: number;
  timestamp: string;
  blob: Blob | null;
}

export interface ValidationResult {
  ok: boolean;
  reason?: string;
}

export function validateFile(file: { name: string; type: string; size: number }): ValidationResult {
  if (file.size <= 0) return { ok: false, reason: "empty file" };
  if (file.size > MAX_BYTES) return { ok: false, reason: "file exceeds the 50 MB limit" };
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const allowedByExt = [
    "pdf", "doc", "docx", "pptx", "xlsx", "md", "markdown", "txt", "json",
    "csv", "png", "jpg", "jpeg", "webp", "mp4", "webm", "mp3", "wav",
  ].includes(ext);
  const allowedByMime = ALLOWED_MIME.includes(file.type);
  if (!allowedByExt && !allowedByMime) {
    return { ok: false, reason: `unsupported type "${file.type || ext}"` };
  }
  return { ok: true };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(UPLOAD_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("files")) {
        req.result.createObjectStore("files", { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexedDB open failed"));
  });
}

function run<T>(db: IDBDatabase, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("files", mode);
    const req = fn(tx.objectStore("files"));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error ?? new Error("indexedDB request failed"));
  });
}

function idFor(name: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.floor(Math.random() * 1e6).toString(36);
  return `${ts}-${rand}-${name.replace(/[^a-z0-9.-]/gi, "_").slice(0, 40)}`;
}

export async function addFile(file: File): Promise<UploadRecord> {
  const check = validateFile({ name: file.name, type: file.type, size: file.size });
  if (!check.ok) throw new Error(check.reason);
  const record: UploadRecord = {
    id: idFor(file.name),
    name: file.name,
    mime: file.type || "application/octet-stream",
    size: file.size,
    timestamp: new Date().toISOString(),
    blob: file,
  };
  const db = await openDb();
  try {
    await run(db, "readwrite", (s) => s.put(record));
  } finally {
    db.close();
  }
  return record;
}

export async function listFiles(): Promise<UploadRecord[]> {
  const db = await openDb();
  try {
    const rows = await run<UploadRecord[]>(db, "readonly", (s) => s.getAll());
    return rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } finally {
    db.close();
  }
}

export async function removeFile(id: string): Promise<void> {
  const db = await openDb();
  try {
    await run(db, "readwrite", (s) => s.delete(id));
  } finally {
    db.close();
  }
}

export async function clearUploads(): Promise<void> {
  const db = await openDb();
  try {
    await run(db, "readwrite", (s) => s.clear());
  } finally {
    db.close();
  }
}

export type ManifestEntry = Omit<UploadRecord, "blob">;

export function manifestOf(rows: UploadRecord[]): ManifestEntry[] {
  return rows.map(({ id, name, mime, size, timestamp }) => ({ id, name, mime, size, timestamp }));
}

export function exportManifest(rows: UploadRecord[]): string {
  return JSON.stringify({ version: 1, entries: manifestOf(rows) }, null, 1);
}

export async function importManifest(json: string): Promise<number> {
  let parsed: { version?: number; entries?: ManifestEntry[] };
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("not valid JSON");
  }
  if (parsed.version !== 1 || !Array.isArray(parsed.entries)) {
    throw new Error("expected {version: 1, entries: [...]}");
  }
  let imported = 0;
  for (const entry of parsed.entries) {
    if (
      typeof entry.id !== "string" ||
      typeof entry.name !== "string" ||
      typeof entry.mime !== "string" ||
      typeof entry.size !== "number" ||
      typeof entry.timestamp !== "string"
    ) {
      throw new Error("manifest entry is missing required fields");
    }
    const db = await openDb();
    try {
      const existing = await run<UploadRecord | undefined>(db, "readonly", (s) => s.get(entry.id));
      if (!existing) {
        await run(db, "readwrite", (s) =>
          s.put({ ...entry, blob: null }), // metadata restored; blob absent
        );
        imported += 1;
      }
    } finally {
      db.close();
    }
  }
  return imported;
}

export function objectUrlFor(record: UploadRecord): string | null {
  return record.blob ? URL.createObjectURL(record.blob) : null;
}
