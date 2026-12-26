import { beforeEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import {
  emptyMastery,
  importMastery,
  markLabComplete,
  markVisited,
  masteryCsv,
  recordQuiz,
  resetMastery,
} from "../src/lib/mastery";
import {
  addFile,
  exportManifest,
  importManifest,
  listFiles,
  removeFile,
  validateFile,
} from "../src/lib/uploadStore";

const fresh = () => {
  localStorage.clear();
  return emptyMastery();
};

describe("mastery tracker", () => {
  beforeEach(() => localStorage.clear());

  it("records visits and labs with timestamps and toggles labs off", () => {
    fresh();
    let state = markVisited("reader/main-book/ch03");
    expect(state.visited["reader/main-book/ch03"]).toBeTruthy();
    state = markVisited("reader/main-book/ch03"); // idempotent
    expect(Object.keys(state.visited)).toHaveLength(1);

    state = markLabComplete("lab-2");
    expect(state.labs["lab-2"]).toBeTruthy();
    state = markLabComplete("lab-2"); // toggle off
    expect(state.labs["lab-2"]).toBeUndefined();
  });

  it("records quiz scores with bounds", () => {
    fresh();
    const state = recordQuiz("quiz-w1", 4, 5);
    expect(state.quiz["quiz-w1"]).toMatchObject({ score: 4, total: 5 });
  });

  it("exports valid JSON and re-imports it (round-trip)", () => {
    fresh();
    markVisited("reader/x");
    markLabComplete("lab-1");
    recordQuiz("quiz-w2", 5, 5);
    const exported = JSON.stringify(JSON.parse(localStorage.getItem("dgw.mastery.v1")!), null, 1);
    localStorage.clear();
    const imported = importMastery(exported);
    expect(Object.keys(imported.visited)).toContain("reader/x");
    expect(imported.labs["lab-1"]).toBeTruthy();
    expect(imported.quiz["quiz-w2"]).toMatchObject({ score: 5, total: 5 });
  });

  it("rejects malformed imports with readable errors", () => {
    expect(() => importMastery("not json")).toThrow(/not valid JSON/);
    expect(() => importMastery("{\"version\": 9}")).toThrow(/unsupported/);
    expect(() =>
      importMastery("{\"version\": 1, \"visited\": [\"array\"]}"),
    ).toThrow(/must be an object/);
    expect(() =>
      importMastery(
        "{\"version\": 1, \"quiz\": {\"q\": {\"score\": 9, \"total\": 5}}}",
      ),
    ).toThrow(/invalid score\/total/);
  });

  it("exports CSV with one row per record and resets cleanly", () => {
    fresh();
    markVisited("home");
    markLabComplete("lab-9");
    recordQuiz("quiz-w1", 3, 5);
    const csv = masteryCsv();
    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe("kind,id,timestamp,score,total");
    expect(lines).toHaveLength(4);
    expect(csv).toContain('"quiz","quiz-w1"');

    resetMastery();
    expect(Object.keys(JSON.parse(localStorage.getItem("dgw.mastery.v1")!).visited)).toHaveLength(0);
  });
});

describe("uploader validation", () => {
  it("accepts supported types and rejects empty/oversized/unknown", () => {
    expect(validateFile({ name: "notes.pdf", type: "application/pdf", size: 1000 }).ok).toBe(true);
    expect(validateFile({ name: "weird.zzz", type: "", size: 1000 }).ok).toBe(false);
    expect(validateFile({ name: "empty.pdf", type: "application/pdf", size: 0 }).ok).toBe(false);
    expect(validateFile({ name: "huge.bin", type: "", size: 51 * 1024 * 1024 }).ok).toBe(false);
    // extension-based acceptance when the MIME is missing (Windows quirk)
    expect(validateFile({ name: "guide.md", type: "", size: 10 }).ok).toBe(true);
  });
});

describe("uploader IndexedDB round-trip", () => {
  beforeEach(() => {
    (globalThis as unknown as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
  });

  function fakeFile(name: string, type: string, content = "hello"): File {
    return new File([content], name, { type });
  }

  it("adds, lists, and removes files", async () => {
    await addFile(fakeFile("guide.pdf", "application/pdf"));
    await addFile(fakeFile("slides.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"));
    let rows = await listFiles();
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.name).sort()).toEqual(["guide.pdf", "slides.pptx"]);

    await removeFile(rows[0].id);
    rows = await listFiles();
    expect(rows).toHaveLength(1);
  });

  it("rejects unsupported files before touching the database", async () => {
    await expect(addFile(fakeFile("virus.exe", "application/x-msdownload"))).rejects.toThrow(/unsupported type/);
    expect(await listFiles()).toHaveLength(0);
  });

  it("exports a manifest and imports it (metadata round-trip)", async () => {
    await addFile(fakeFile("book.pdf", "application/pdf"));
    const rows = await listFiles();
    const manifest = exportManifest(rows);
    expect(manifest).toContain('"version": 1');

    await clearForTest();
    const imported = await importManifest(manifest);
    expect(imported).toBe(1);
    const restored = await listFiles();
    expect(restored[0].name).toBe("book.pdf");
    expect(restored[0].blob).toBeNull(); // metadata restored, blob absent
  });

  it("rejects malformed manifests", async () => {
    await expect(importManifest("nope")).rejects.toThrow(/not valid JSON/);
    await expect(importManifest('{"version": 2, "entries": []}')).rejects.toThrow(/expected/);
    await expect(
      importManifest('{"version": 1, "entries": [{"id": 1}]}'),
    ).rejects.toThrow(/missing required fields/);
  });
});

async function clearForTest(): Promise<void> {
  const { clearUploads } = await import("../src/lib/uploadStore");
  await clearUploads();
}
