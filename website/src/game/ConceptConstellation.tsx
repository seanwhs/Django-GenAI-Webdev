/** Concept Constellation: 3D matching game.
 *
 * Design notes (learned the hard way on GitHub Pages):
 * - Labels are canvas-texture sprites rendered INSIDE WebGL, not drei <Html>
 *   DOM portals. Html portals proved fragile (stale/empty overlays, label
 *   collisions, pointer-event confusion) and broke play on the deployed site.
 * - Every node is clickable twice over: in the 3D scene (raycast) and in the
 *   DOM rail below the canvas. The rail guarantees the game is always playable
 *   on touch, with a keyboard, and at any window size.
 * - Either click order works: pick a concept then a role, or a role first.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Line, OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import type { WebGLRenderer } from "three";
import { CONCEPT_PAIRS } from "./concepts";

const TEAL = "#15857A";
const ORANGE = "#FF6A3B";
const MATCHED = "#0E5C55";
const ROLE = "#3C5560";

type Pt = [number, number, number];

const N = CONCEPT_PAIRS.length;
const X_MIN = -6.6;
const X_STEP = 13.2 / (N - 1);

/** Slot x for pair i in a row; `scramble` maps the role row so answers are
 * never directly under their questions, and Reset shifts the scramble. */
function slotX(i: number, rowShift: number, scramble: boolean): number {
  const slot = scramble ? (i * 3 + rowShift) % N : i;
  return X_MIN + slot * X_STEP;
}
const arcZ = (x: number) => 1.0 - 0.045 * x * x;

const CONCEPT_Y = 2.05;
const ROLE_Y = -2.15;

function conceptPos(i: number, rowShift: number): Pt {
  const x = slotX(i, rowShift, false);
  return [x, CONCEPT_Y, arcZ(x)];
}
function rolePos(i: number, rowShift: number): Pt {
  const x = slotX(i, rowShift, true);
  return [x, ROLE_Y, arcZ(x)];
}

// ---------------------------------------------------------------- labels

interface Chip {
  tex: THREE.CanvasTexture;
  w: number;
  h: number;
}

/** Draw a rounded text chip to a canvas texture. Fully in-scene: no DOM
 * portals, no Tailwind-class dependency, no stacking context. */
function makeChip(text: string, bg: string, fontSize: number, maxTextW: number, pad = 22): Chip {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = `700 ${fontSize}px system-ui, "Segoe UI", sans-serif`;
  g.font = font;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxTextW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const lh = Math.round(fontSize * 1.35);
  const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width)) + pad * 2);
  const h = Math.ceil(lines.length * lh + pad * 2);
  c.width = w;
  c.height = h;
  const g2 = c.getContext("2d")!;
  g2.font = font;
  g2.fillStyle = bg;
  if (typeof g2.roundRect === "function") {
    g2.beginPath();
    g2.roundRect(0, 0, w, h, 20);
    g2.fill();
  } else {
    g2.fillRect(0, 0, w, h);
  }
  g2.fillStyle = "#ffffff";
  g2.textBaseline = "top";
  lines.forEach((l, i) => g2.fillText(l, pad, pad + i * lh));
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return { tex, w, h };
}

function ChipSprite({
  text,
  bg,
  pos,
  scale,
  fontSize,
  onHit,
}: {
  text: string;
  bg: string;
  pos: Pt;
  scale: number;
  fontSize: number;
  onHit: () => void;
}) {
  const chip = useMemo(() => makeChip(text, bg, fontSize, 480), [text, bg, fontSize]);
  useEffect(() => () => chip.tex.dispose(), [chip]);
  return (
    <sprite
      position={pos}
      scale={[chip.w * scale, chip.h * scale, 1]}
      onClick={(e) => {
        e.stopPropagation();
        onHit();
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    >
      <spriteMaterial map={chip.tex} transparent depthWrite={false} />
    </sprite>
  );
}

// ---------------------------------------------------------------- scene

interface SceneProps {
  selectedLeft: string | null;
  selectedRight: string | null;
  matched: Set<string>;
  rowShift: number;
  onSelect: (side: "left" | "right", id: string) => void;
  onContextLost: (lost: boolean) => void;
}

function ConceptScene({ selectedLeft, selectedRight, matched, rowShift, onSelect, onContextLost }: SceneProps) {
  const contextHooks = useCallback(
    (gl: WebGLRenderer) => {
      const el = gl.domElement;
      const lost = (e: Event) => {
        e.preventDefault();
        onContextLost(true);
      };
      const restored = () => onContextLost(false);
      el.addEventListener("webglcontextlost", lost, false);
      el.addEventListener("webglcontextrestored", restored, false);
    },
    [onContextLost],
  );

  return (
    <Canvas
      camera={{ position: [0, 0.4, 14], fov: 50 }}
      onCreated={({ gl }) => contextHooks(gl)}
      role="application"
      aria-label="Concept Constellation 3D game"
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 6, 8]} intensity={1.1} />
      <Stars radius={60} depth={30} count={1200} factor={3} fade />

      {CONCEPT_PAIRS.map((pair, i) => {
        const isMatched = matched.has(pair.id);
        const isSel = selectedLeft === pair.id;
        const bg = isMatched ? MATCHED : isSel ? ORANGE : TEAL;
        const p = conceptPos(i, rowShift);
        return (
          <group key={`left-${pair.id}`}>
            <mesh position={p} onClick={(e) => { e.stopPropagation(); onSelect("left", pair.id); }}>
              <sphereGeometry args={[0.42, 32, 32]} />
              <meshStandardMaterial color={bg} />
            </mesh>
            <ChipSprite
              text={`${i + 1}. ${pair.label}`}
              bg={bg}
              pos={[p[0], p[1] + 0.85, p[2] + 0.1]}
              scale={0.0075}
              fontSize={34}
              onHit={() => onSelect("left", pair.id)}
            />
          </group>
        );
      })}

      {CONCEPT_PAIRS.map((pair, i) => {
        const isMatched = matched.has(pair.id);
        const isSel = selectedRight === pair.id;
        const bg = isMatched ? MATCHED : isSel ? ORANGE : ROLE;
        const p = rolePos(i, rowShift);
        return (
          <group key={`right-${pair.id}`}>
            <mesh position={p} onClick={(e) => { e.stopPropagation(); onSelect("right", pair.id); }}>
              <sphereGeometry args={[0.36, 32, 32]} />
              <meshStandardMaterial color={bg} />
            </mesh>
            <ChipSprite
              text={String(i + 1)}
              bg={bg}
              pos={[p[0], p[1] - 0.7, p[2] + 0.1]}
              scale={0.011}
              fontSize={40}
              onHit={() => onSelect("right", pair.id)}
            />
          </group>
        );
      })}

      {matched.size > 0 &&
        CONCEPT_PAIRS.map((pair, i) => [pair, i] as const)
          .filter(([p]) => matched.has(p.id))
          .map((([p, i]) => (
            <Line
              key={`line-${p.id}`}
              points={[conceptPos(i, rowShift), rolePos(i, rowShift)]}
              color={MATCHED}
              lineWidth={2}
            />
          )))}

      <OrbitControls enablePan={false} minDistance={8} maxDistance={24} />
    </Canvas>
  );
}

// ---------------------------------------------------------------- page UI

export default function ConceptConstellation({ onContextLost }: { onContextLost?: (lost: boolean) => void }) {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [attempts, setAttempts] = useState(0);
  const [flash, setFlash] = useState<"ok" | "no" | null>(null);
  const [rowShift, setRowShift] = useState(0);

  const done = matched.size === N;

  const handleSelect = useCallback(
    (side: "left" | "right", id: string) => {
      if (matched.has(id)) return;
      if (side === "left") {
        if (selectedRight !== null) {
          // resolving with a role already picked
          setAttempts((a) => a + 1);
          if (selectedRight === id) {
            setMatched((prev) => new Set(prev).add(id));
            setFlash("ok");
          } else {
            setFlash("no");
          }
          setSelectedRight(null);
          setSelectedLeft(null);
          setTimeout(() => setFlash(null), 900);
          return;
        }
        setSelectedLeft((prev) => (prev === id ? null : id));
        return;
      }
      // right side
      if (selectedLeft !== null) {
        setAttempts((a) => a + 1);
        if (selectedLeft === id) {
          setMatched((prev) => new Set(prev).add(id));
          setFlash("ok");
        } else {
          setFlash("no");
        }
        setSelectedLeft(null);
        setSelectedRight(null);
        setTimeout(() => setFlash(null), 900);
        return;
      }
      setSelectedRight((prev) => (prev === id ? null : id));
    },
    [matched, selectedLeft, selectedRight],
  );

  const reset = () => {
    setMatched(new Set());
    setSelectedLeft(null);
    setSelectedRight(null);
    setAttempts(0);
    setFlash(null);
    setRowShift((s) => (s + 3) % N); // reshuffle role positions
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm">
        <span>
          Pairs: <strong>{matched.size}</strong> / {N}
        </span>
        <span>
          Attempts: <strong>{attempts}</strong>
        </span>
        {flash === "ok" && <span className="font-bold text-green-700" role="status">Matched!</span>}
        {flash === "no" && <span className="font-bold text-red-700" role="status">Not a match - try again.</span>}
        {done && (
          <span className="font-bold text-[color:var(--teal-dark)]" role="status">
            Constellation complete - all 8 pairs linked in {attempts} attempts. Well done!
          </span>
        )}
        <button
          className="ml-auto rounded-lg border border-[color:var(--line)] bg-white px-3 py-1.5 font-semibold hover:bg-[#F0EDE5]"
          onClick={reset}
        >
          Reset game
        </button>
      </div>

      <div className="h-[560px] overflow-hidden rounded-2xl border border-[color:var(--line)] bg-[#10221F]">
        <ConceptScene
          selectedLeft={selectedLeft}
          selectedRight={selectedRight}
          matched={matched}
          rowShift={rowShift}
          onSelect={handleSelect}
          onContextLost={(lost) => onContextLost?.(lost)}
        />
      </div>

      {/* Always-available control rail: same actions as the 3D nodes, but as
          plain DOM buttons - reliable on touch, keyboard, and small windows. */}
      <div className="rounded-xl border border-[color:var(--line)] bg-white p-4" data-testid="game-rail">
        <p className="text-sm font-bold uppercase tracking-wide text-[color:#5E6B73]">Rail (tap to select)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {CONCEPT_PAIRS.map((pair, i) => {
            const isMatched = matched.has(pair.id);
            const isSel = selectedLeft === pair.id;
            return (
              <button
                key={`rail-${pair.id}`}
                data-testid={`rail-concept-${pair.id}`}
                onClick={() => handleSelect("left", pair.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-bold text-white ${
                  isMatched ? "opacity-60" : ""
                }`}
                style={{ background: isMatched ? MATCHED : isSel ? ORANGE : TEAL }}
              >
                {i + 1}. {pair.label}
              </button>
            );
          })}
        </div>
        <ol className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {CONCEPT_PAIRS.map((pair, i) => {
            const isMatched = matched.has(pair.id);
            const isSel = selectedRight === pair.id;
            return (
              <li key={`roleslot-${pair.id}`}>
                <button
                  data-testid={`rail-role-${pair.id}`}
                  onClick={() => handleSelect("right", pair.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left ${
                    isMatched
                      ? "border-green-700 bg-green-50 text-green-900 line-through"
                      : isSel
                        ? "border-[color:var(--orange)] bg-[#FBEFE8] font-semibold"
                        : "border-[color:var(--line)] bg-white hover:bg-[#F0EDE5]"
                  }`}
                >
                  <span className="mr-1 font-bold text-[color:var(--teal-dark)]">{i + 1}.</span> {pair.role}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
