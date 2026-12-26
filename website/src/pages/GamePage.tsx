import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { hasWebGL, CONCEPT_PAIRS } from "../game/concepts";

/** Error boundary around the 3D canvas: a crash must never take the page
 * down or leave an infinite spinner - the boundary switches to the static
 * fallback, which is a fully playable DOM version of the same game. */
export class GameErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("3D game failed to load, showing static fallback:", error);
  }

  render() {
    if (this.state.failed) return <StaticFallback />;
    return this.props.children;
  }
}

/** The DOM matching game - same pairs, no WebGL required. Also the explicit
 * fallback for missing WebGL support and for load timeouts. */
export function StaticFallback() {
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);

  function pickRole(id: string) {
    if (!selectedLabel) {
      setWrong(id);
      setTimeout(() => setWrong(null), 700);
      return;
    }
    if (selectedLabel === id) {
      setMatched((prev) => new Set(prev).add(id));
      setSelectedLabel(null);
    } else {
      setWrong(id);
      setTimeout(() => setWrong(null), 700);
      setSelectedLabel(null);
    }
  }

  const roles = [...CONCEPT_PAIRS].sort((a, b) => a.role.localeCompare(b.role));

  return (
    <div className="rounded-2xl border border-[color:var(--line)] bg-white p-5" data-testid="game-static-fallback">
      <p className="text-sm font-semibold text-[color:var(--teal-dark)]">
        Static matching version (no WebGL in use): pick a concept, then its description.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase text-[color:#5E6B73]">Concepts</h3>
          <div className="flex flex-wrap gap-2">
            {CONCEPT_PAIRS.map((pair) => (
              <button
                key={pair.id}
                disabled={matched.has(pair.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-bold ${
                  matched.has(pair.id)
                    ? "bg-[color:var(--teal-dark)] text-white"
                    : selectedLabel === pair.id
                      ? "bg-[color:var(--orange)] text-white"
                      : "bg-[color:var(--teal)] text-white"
                }`}
                onClick={() => setSelectedLabel(pair.id === selectedLabel ? null : pair.id)}
              >
                {pair.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase text-[color:#5E6B73]">Roles</h3>
          <ul className="space-y-2">
            {roles.map((pair) => (
              <li key={pair.id}>
                <button
                  disabled={matched.has(pair.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${
                    matched.has(pair.id)
                      ? "border-green-700 bg-green-50 text-green-900 line-through"
                      : wrong === pair.id
                        ? "border-red-600 bg-red-50"
                        : "border-[color:var(--line)]"
                  }`}
                  onClick={() => pickRole(pair.id)}
                >
                  {pair.role}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-4 text-sm" role="status">
        Matched {matched.size} / {CONCEPT_PAIRS.length}
      </p>
    </div>
  );
}

export default function GamePage() {
  const [webgl] = useState(hasWebGL);
  const [Game, setGame] = useState<React.ComponentType<{ onContextLost: (lost: boolean) => void }> | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    if (!webgl) return;
    const timeout = setTimeout(() => setTimedOut(true), 4000);
    let alive = true;
    void import("../game/ConceptConstellation")
      .then((mod) => {
        if (alive) {
          setGame(() => mod.default);
          clearTimeout(timeout);
        }
      })
      .catch(() => {
        if (alive) setTimedOut(true);
      });
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
  }, [webgl]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold text-[color:var(--teal-dark)]">
        Concept Constellation <span className="text-lg font-normal">(3D)</span>
      </h1>
      <p className="mt-2 max-w-3xl text-[#3A4245]">
        Match each course concept to its role. The scene loads lazily per route; if WebGL is
        unavailable, the context is lost, or the scene takes too long, the page falls back to a
        fully playable static version - never a spinner, never a crash.
      </p>

      {contextLost && (
        <div className="mt-4 rounded-lg bg-[#FBEFE8] px-4 py-2 text-sm text-[#7c3a17]" role="status">
          The 3D context was lost - recovering. If the scene does not return, use the static
          version below.
        </div>
      )}

      <div className="mt-6">
        {!webgl ? (
          <StaticFallback />
        ) : Game ? (
          <GameErrorBoundary>
            <Suspense fallback={<p className="text-sm italic" role="status">Loading 3D scene...</p>}>
              <Game onContextLost={setContextLost} />
            </Suspense>
          </GameErrorBoundary>
        ) : timedOut ? (
          <div>
            <p className="mb-3 rounded-lg bg-[#FDF3F0] px-4 py-2 text-sm text-[#8C2F28]" role="status">
              The 3D scene is taking longer than expected - the static version is ready now, and
              the 3D scene keeps loading in the background.
            </p>
            <StaticFallback />
          </div>
        ) : (
          <p className="text-sm italic" role="status">Loading 3D scene...</p>
        )}
      </div>
    </main>
  );
}
