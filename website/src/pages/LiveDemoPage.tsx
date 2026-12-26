import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { appFrameUrl } from "../lib/api";

/** The embedded reference app: a sandboxed iframe with Reset / Sandbox State,
 * View Source / Open Tutorial Step, and a Full-Screen toggle. The app itself
 * shows the "client-side sandbox mode" banner when it runs on the sandbox
 * adapter (or offline). */
export default function LiveDemoPage() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  function reset() {
    // ask the embedded app to clear its IndexedDB, then reload the frame
    frameRef.current?.contentWindow?.postMessage("studyforge:reset", "*");
    setTimeout(() => {
      if (frameRef.current) {
        frameRef.current.src = `${appFrameUrl()}?adapter=sandbox&t=${Date.now()}`;
      }
    }, 400);
  }

  function toggleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      setFullscreen(false);
    } else {
      void el.requestFullscreen?.().then(() => setFullscreen(true)).catch(() => setFullscreen(false));
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold text-[color:var(--teal-dark)]">Live demo: StudyForge companion</h1>
      <p className="mt-2 text-[#3A4245]">
        This is the course's reference application (React 19 + TypeScript) embedded with a
        relative base. In sandbox mode it runs entirely client-side - IndexedDB storage plus the
        deterministic fake provider from Chapter 9 - so nothing leaves your browser, even offline.
        Point it at a real Django backend by building the app with <code className="inline">VITE_API_BASE</code>{" "}
        set (tutorial part 6).
      </p>

      <div className="mt-4 flex flex-wrap gap-2 no-print">
        <button
          className="rounded-lg bg-[color:var(--teal)] px-4 py-2 text-sm font-semibold text-white"
          onClick={reset}
          data-testid="demo-reset"
        >
          Reset / sandbox state
        </button>
        <button
          className="rounded-lg border border-[color:var(--teal)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--teal-dark)]"
          onClick={() => setShowSource((s) => !s)}
        >
          {showSource ? "Hide source map" : "View source / open tutorial step"}
        </button>
        <button
          className="rounded-lg border border-[color:var(--line)] bg-white px-4 py-2 text-sm font-semibold"
          onClick={toggleFullscreen}
        >
          {fullscreen ? "Exit full screen" : "Full screen"}
        </button>
        <a
          className="rounded-lg border border-[color:var(--line)] bg-white px-4 py-2 text-sm font-semibold"
          href={appFrameUrl()}
          target="_blank"
          rel="noreferrer"
        >
          Open standalone
        </a>
      </div>

      {showSource && (
        <div className="mt-3 rounded-xl border border-[color:var(--line)] bg-white p-4 text-sm" data-testid="source-map">
          <p className="font-semibold text-[color:var(--teal-dark)]">Where each feature lives</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              Adapter seam (sandbox vs HTTP):{" "}
              <code className="inline">app/src/lib/adapters.ts</code> -{" "}
              <Link className="text-[color:var(--teal-dark)] underline" to="/tutorials/part-07-ai-service-layer">
                tutorial part 7
              </Link>
            </li>
            <li>
              API client with the three UI states:{" "}
              <code className="inline">app/src/components/NoteListView.tsx</code> -{" "}
              <Link className="text-[color:var(--teal-dark)] underline" to="/tutorials/part-06-react-client">
                tutorial part 6
              </Link>
            </li>
            <li>
              Quiz grading (structure assertions):{" "}
              <code className="inline">app/src/lib/adapters.ts, scoreQuiz()</code> -{" "}
              <Link className="text-[color:var(--teal-dark)] underline" to="/tutorials/part-07-ai-service-layer">
                Lab 6
              </Link>
            </li>
            <li>
              IndexedDB storage: <code className="inline">app/src/lib/db.ts</code>
            </li>
          </ul>
        </div>
      )}

      {offline && (
        <div className="mt-3 rounded-lg bg-[#FBEFE8] px-3 py-2 text-sm text-[#7c3a17]" role="status">
          You are offline - the embedded app keeps working in client-side sandbox mode.
        </div>
      )}

      <div
        ref={containerRef}
        className={`mt-4 overflow-hidden rounded-2xl border border-[color:var(--line)] bg-white ${
          fullscreen ? "flex h-screen flex-col justify-center bg-[color:var(--paper)]" : ""
        }`}
      >
        <iframe
          ref={frameRef}
          src={`${appFrameUrl()}?adapter=sandbox`}
          title="StudyForge companion app"
          className={`w-full rounded-xl ${fullscreen ? "h-[80vh]" : "h-[720px]"}`}
          sandbox="allow-scripts allow-same-origin allow-forms"
          data-testid="demo-frame"
        />
      </div>
      <p className="mt-2 text-xs text-[color:#5E6B73]">
        The iframe is sandboxed (no top-level navigation, no popups). State lives in the app's own
        IndexedDB; Reset clears it via a postMessage the app listens for.
      </p>
    </main>
  );
}
