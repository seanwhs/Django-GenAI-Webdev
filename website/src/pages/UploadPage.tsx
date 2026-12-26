import { useEffect, useRef, useState } from "react";
import {
  addFile,
  clearUploads,
  exportManifest,
  importManifest,
  listFiles,
  objectUrlFor,
  removeFile,
  type UploadRecord,
} from "../lib/uploadStore";

export default function UploadPage() {
  const [rows, setRows] = useState<UploadRecord[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function refresh() {
    void listFiles().then(setRows).catch((e: Error) => setMessage({ ok: false, text: e.message }));
  }

  useEffect(refresh, []);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    let okCount = 0;
    for (const file of Array.from(files)) {
      try {
        await addFile(file);
        okCount += 1;
      } catch (e) {
        setMessage({ ok: false, text: `${file.name}: ${(e as Error).message}` });
      }
    }
    if (okCount > 0) {
      setMessage({ ok: true, text: `Added ${okCount} file(s) to the library.` });
    }
    refresh();
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-3xl font-bold text-[color:var(--teal-dark)]">Content library</h1>
      <p className="mt-2 text-[#3A4245]">
        Add your own material - books, docs, comics, videos, slides, guides, stories. Files are
        validated (type and the 50 MB limit) and stored in this browser's IndexedDB. Export the
        manifest as JSON and import it on another device; only metadata travels in the manifest.
      </p>

      <div
        className={`mt-6 rounded-2xl border-2 border-dashed p-8 text-center ${
          dragOver ? "border-[color:var(--teal)] bg-[#EAF3F1]" : "border-[color:var(--line)] bg-white"
        }`}
        data-testid="dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFiles(e.dataTransfer.files);
        }}
      >
        <p className="font-semibold text-[color:var(--teal-dark)]">Drag and drop files here</p>
        <p className="mt-1 text-sm text-[color:#5E6B73]">
          pdf, doc(x), pptx, xlsx, md, txt, json, csv, png, jpg, webp, mp4, webm, mp3, wav - up to 50 MB each
        </p>
        <button
          className="mt-4 rounded-lg bg-[color:var(--teal)] px-4 py-2 text-sm font-semibold text-white"
          onClick={() => inputRef.current?.click()}
        >
          Or choose files
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          aria-label="Choose files to upload"
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      {message && (
        <p
          className={`mt-3 rounded-lg px-3 py-2 text-sm ${message.ok ? "bg-[#EAF3F1] text-green-800" : "bg-red-50 text-red-800"}`}
          role="status"
        >
          {message.text}
        </p>
      )}

      <ul className="mt-6 space-y-2">
        {rows.length === 0 && (
          <li className="rounded-xl border border-dashed border-[color:var(--line)] p-6 text-center text-sm text-[color:#5E6B73]">
            The library is empty.
          </li>
        )}
        {rows.map((row) => {
          const url = objectUrlFor(row);
          return (
            <li key={row.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[color:var(--line)] bg-white p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{row.name}</p>
                <p className="text-xs text-[color:#5E6B73]">
                  {row.mime} - {(row.size / 1024).toFixed(1)} KB -{" "}
                  {new Date(row.timestamp).toLocaleString()}
                  {row.blob ? "" : " - metadata only (blob not imported)"}
                </p>
              </div>
              {url && (
                <a
                  href={url}
                  download={row.name}
                  className="rounded-lg border border-[color:var(--teal)] px-3 py-1.5 text-sm text-[color:var(--teal-dark)]"
                >
                  Open
                </a>
              )}
              <button
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-sm text-red-800"
                onClick={() => {
                  void removeFile(row.id).then(refresh);
                }}
              >
                Remove
              </button>
            </li>
          );
        })}
      </ul>

      <section className="no-print mt-8 rounded-xl border border-[color:var(--line)] bg-white p-4">
        <h2 className="text-lg font-bold text-[color:var(--teal-dark)]">Library manifest</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            className="rounded-lg bg-[color:var(--teal)] px-4 py-2 text-sm font-semibold text-white"
            onClick={() => {
              void listFiles().then((current) => {
                const blob = new Blob([exportManifest(current)], { type: "application/json" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = "library-manifest.json";
                a.click();
              });
            }}
          >
            Export manifest (JSON)
          </button>
          <label className="cursor-pointer rounded-lg border border-[color:var(--teal)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--teal-dark)]">
            Import manifest
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then(async (text) => {
                  try {
                    const count = await importManifest(text);
                    setMessage({ ok: true, text: `Imported ${count} manifest entries.` });
                    refresh();
                  } catch (err) {
                    setMessage({ ok: false, text: (err as Error).message });
                  }
                });
              }}
            />
          </label>
          <button
            className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-800"
            onClick={() => {
              void clearUploads().then(() => {
                refresh();
                setMessage({ ok: true, text: "Library cleared." });
              });
            }}
          >
            Clear library
          </button>
        </div>
      </section>
    </main>
  );
}
