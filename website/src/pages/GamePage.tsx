import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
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

/** Instructions shown in both the 3D and static versions of the game. */
function HowToPlay() {
  return (
    <section
      className="mt-4 rounded-xl border border-dashed border-[color:var(--teal)] bg-[#F0EDE5] p-4 text-sm text-[#3A4245]"
      aria-label="How to play"
    >
      <h2 className="text-sm font-bold uppercase tracking-wide text-[color:var(--teal-dark)]">How to play</h2>
      <ol className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
        <li>1. The sky shows 8 numbered course concepts (top arc) and 8 role descriptions (bottom dots), shuffled.</li>
        <li>2. Click one item, then its matching partner; the rail buttons under the scene work too and order is free - pick either side first.</li>
        <li>3. A correct pair turns deep green, links with a line and stays crossed out in the rail. A wrong try flashes red, costs one attempt, and lets you retry immediately.</li>
        <li>4. Goal: link all 8 pairs in as few attempts as possible - the counter is your score.</li>
        <li>5. Drag to orbit the constellation, scroll or pinch to zoom.</li>
        <li>6. Reset game clears all progress and shuffles the descriptions to new positions.</li>
      </ol>
    </section>
  );
}

/** The DOM matching game - same pairs, no WebGL required. Also the explicit
 * fallback for missing WebGL support and for load timeouts. Fully playable:
 * either-side-first matching, attempt counter, and its own reset button. */
export function StaticFallback() {
  const [selected, setSelected] = useState<{ side: "concept" | "role"; id: string } | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [attempts, setAttempts] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const [rowShift, setRowShift] = useState(2); // role list starts scrambled

  function pick(side: "concept" | "role", id: string) {
    if (matched.has(id)) return;
    if (selected && selected.side === side) {
      setSelected(null); // deselect
      return;
    }
    if (!selected) {
      setSelected({ side, id });
      return;
    }
    setAttempts((a) => a + 1);
    if (selected.id === id) {
      setMatched((prev) => new Set(prev).add(id));
    } else {
      setWrong(`${side}:${id}`);
      setTimeout(() => setWrong(null), 700);
    }
    setSelected(null);
  }

  const roles = useMemo(() => {
    const arr = [...CONCEPT_PAIRS];
    const n = arr.length;
    return Array.from({ length: n }, (_, i) => arr[(i * 3 + rowShift) % n]);
  }, [rowShift]);

  const done = matched.size === CONCEPT_PAIRS.length;

  return (
    <div className="rounded-2xl border border-[color:var(--line)] bg-white p-5" data-testid="game-static-fallback">
      <p className="text-sm font-semibold text-[color:var(--teal-dark)]">
        Static matching version (no WebGL in use): pick a concept, then its description - or either way round.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase text-[color:#5E6B73]">Concepts</h3>
          <div className="flex flex-wrap gap-2">
            {CONCEPT_PAIRS.map((pair, i) => (
              <button
                key={pair.id}
                data-testid={`static-concept-${pair.id}`}
                disabled={matched.has(pair.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-bold ${
                  matched.has(pair.id)
                    ? "bg-[color:var(--teal-dark)] text-white opacity-70"
                    : selected?.side === "concept" && selected.id === pair.id
                      ? "bg-[color:var(--orange)] text-white"
                      : "bg-[color:var(--teal)] text-white"
                }`}
                onClick={() => pick("concept", pair.id)}
              >
                {i + 1}. {pair.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold uppercase text-[color:#5E6B73]">Roles (shuffled)</h3>
          <ul className="space-y-2">
            {roles.map((pair) => (
              <li key={pair.id}>
                <button
                  data-testid={`static-role-${pair.id}`}
                  disabled={matched.has(pair.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${
                    matched.has(pair.id)
                      ? "border-green-700 bg-green-50 text-green-900 line-through"
                      : wrong === `role:${pair.id}`
                        ? "border-red-600 bg-red-50"
                        : selected?.side === "role" && selected.id === pair.id
                          ? "border-[color:var(--orange)] bg-[#FBEFE8] font-semibold"
                          : "border-[color:var(--line)]"
                  }`}
                  onClick={() => pick("role", pair.id)}
                >
                  {pair.role}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        <p role="status">
          Matched <strong>{matched.size}</strong> / {CONCEPT_PAIRS.length} - Attempts: <strong>{attempts}</strong>
        </p>
        {done && (
          <p className="font-bold text-[color:var(--teal-dark)]" role="status">
            All pairs found in {attempts} attempts!
          </p>
        )}
        <button
          data-testid="static-reset"
          className="ml-auto rounded-lg border border-[color:var(--line)] bg-white px-3 py-1.5 font-semibold hover:bg-[#F0EDE5]"
          onClick={() => {
            setMatched(new Set());
            setSelected(null);
            setAttempts(0);
            setWrong(null);
            setRowShift((s) => (s + 3) % CONCEPT_PAIRS.length);
          }}
        >
          Reset game
        </button>
      </div>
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
        Match each course concept to its role. Click a concept, then the description you believe -
        or start from either side. The rail under the scene mirrors every 3D node, so the game is
        fully playable with touch, keyboard, or without WebGL (the page falls back to a static
        version automatically - never a spinner, never a crash).
      </p>

      <HowToPlay />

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
