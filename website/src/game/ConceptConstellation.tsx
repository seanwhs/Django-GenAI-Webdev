import { useCallback, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, Line, OrbitControls, Stars } from "@react-three/drei";
import type { WebGLRenderer } from "three";
import { CONCEPT_PAIRS } from "./concepts";

const TEAL = "#15857A";
const ORANGE = "#FF6A3B";
const MATCHED = "#0E5C55";

function nodePositions(count: number, radius: number, y: number): [number, number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius] as [number, number, number];
  });
}

interface SceneProps {
  selectedLeft: string | null;
  selectedRight: string | null;
  matched: Set<string>;
  onSelect: (side: "left" | "right", id: string) => void;
  onContextLost: (lost: boolean) => void;
}

function ConceptScene({ selectedLeft, selectedRight, matched, onSelect, onContextLost }: SceneProps) {
  const leftPositions = useMemo(() => nodePositions(CONCEPT_PAIRS.length, 5.2, 1.4), []);
  const rightPositions = useMemo(() => nodePositions(CONCEPT_PAIRS.length, 5.2, -1.8), []);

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
      camera={{ position: [0, 3.2, 12], fov: 50 }}
      onCreated={({ gl }) => contextHooks(gl)}
      role="application"
      aria-label="Concept Constellation 3D game"
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 6, 8]} intensity={1.1} />
      <Stars radius={60} depth={30} count={1200} factor={3} fade />

      {CONCEPT_PAIRS.map((pair, i) => {
        const isMatched = matched.has(pair.id);
        const isSelected = selectedLeft === pair.id;
        return (
          <group key={`left-${pair.id}`} position={leftPositions[i]}>
            <mesh
              onClick={() => onSelect("left", pair.id)}
              data-testid={`node-left-${pair.id}`}
            >
              <sphereGeometry args={[0.52, 32, 32]} />
              <meshStandardMaterial color={isMatched ? MATCHED : isSelected ? ORANGE : TEAL} />
            </mesh>
            <Html center distanceFactor={11}>
              <button
                className="pointer-events-auto rounded-md border px-2 py-1 text-xs font-bold"
                style={{
                  background: isMatched ? MATCHED : isSelected ? ORANGE : TEAL,
                  color: "white",
                  borderColor: "white",
                }}
                onClick={() => onSelect("left", pair.id)}
              >
                {pair.label}
              </button>
            </Html>
          </group>
        );
      })}

      {CONCEPT_PAIRS.map((pair, i) => {
        const isMatched = matched.has(pair.id);
        const isSelected = selectedRight === pair.id;
        return (
          <group key={`right-${pair.id}`} position={rightPositions[i]}>
            <mesh onClick={() => onSelect("right", pair.id)}>
              <sphereGeometry args={[0.42, 32, 32]} />
              <meshStandardMaterial color={isMatched ? MATCHED : isSelected ? ORANGE : "#3C5560"} />
            </mesh>
            <Html center distanceFactor={11}>
              <button
                className="pointer-events-auto rounded-md border px-2 py-1 text-xs"
                style={{
                  background: isMatched ? MATCHED : isSelected ? ORANGE : "#22333B",
                  color: "white",
                  borderColor: "white",
                }}
                onClick={() => onSelect("right", pair.id)}
              >
                {pair.role}
              </button>
            </Html>
          </group>
        );
      })}

      {matched.size > 0 &&
        CONCEPT_PAIRS.filter((p) => matched.has(p.id)).map((pair) => (
          <Line
            key={`line-${pair.id}`}
            points={[leftPositions[CONCEPT_PAIRS.indexOf(pair)], rightPositions[CONCEPT_PAIRS.indexOf(pair)]]}
            color={MATCHED}
            lineWidth={2}
          />
        ))}

      <OrbitControls enablePan={false} minDistance={7} maxDistance={18} />
    </Canvas>
  );
}

export default function ConceptConstellation({ onContextLost }: { onContextLost?: (lost: boolean) => void }) {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [attempts, setAttempts] = useState(0);
  const [flash, setFlash] = useState<"ok" | "no" | null>(null);

  const done = matched.size === CONCEPT_PAIRS.length;

  const handleSelect = useCallback(
    (side: "left" | "right", id: string) => {
      if (matched.has(id)) return;
      if (side === "left") {
        setSelectedLeft(id === selectedLeft ? null : id);
        return;
      }
      setSelectedRight(id);
      setAttempts((a) => a + 1);
      if (selectedLeft === null) {
        setFlash("no");
        setTimeout(() => setFlash(null), 900);
        return;
      }
      if (selectedLeft === id) {
        setMatched((prev) => new Set(prev).add(id));
        setFlash("ok");
      } else {
        setFlash("no");
      }
      setSelectedLeft(null);
      setSelectedRight(null);
      setTimeout(() => setFlash(null), 900);
    },
    [matched, selectedLeft, selectedRight],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[color:var(--line)] bg-white px-4 py-3 text-sm">
        <span>
          Pairs: <strong>{matched.size}</strong> / {CONCEPT_PAIRS.length}
        </span>
        <span>
          Attempts: <strong>{attempts}</strong>
        </span>
        <span className="text-[color:#5E6B73]">
          Click a teal concept, then its matching description. Drag to orbit.
        </span>
        {flash === "ok" && <span className="font-bold text-green-700" role="status">Matched!</span>}
        {flash === "no" && <span className="font-bold text-red-700" role="status">Not a match - try again.</span>}
        {done && <span className="font-bold text-[color:var(--teal-dark)]" role="status">Constellation complete - well reviewed!</span>}
        <button
          className="ml-auto rounded-lg border border-[color:var(--line)] px-3 py-1.5"
          onClick={() => {
            setMatched(new Set());
            setSelectedLeft(null);
            setSelectedRight(null);
            setAttempts(0);
          }}
        >
          Reset game
        </button>
      </div>

      <div className="h-[560px] overflow-hidden rounded-2xl border border-[color:var(--line)] bg-[#10221F]">
        <ConceptScene
          selectedLeft={selectedLeft}
          selectedRight={selectedRight}
          matched={matched}
          onSelect={handleSelect}
          onContextLost={(lost) => onContextLost?.(lost)}
        />
      </div>
    </div>
  );
}
