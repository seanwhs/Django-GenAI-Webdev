/** WebGL capability detection and helpers for the 3D game's fallback UI. */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export const CONCEPT_PAIRS: { id: string; label: string; role: string }[] = [
  { id: "orm", label: "ORM", role: "translates Python objects to parameterized SQL" },
  { id: "view", label: "View", role: "the request handler: request in, response out" },
  { id: "serializer", label: "Serializer", role: "the API's contract boundary" },
  { id: "fake", label: "FakeProvider", role: "tests and sandbox run offline" },
  { id: "sse", label: "SSE", role: "tokens stream as they are generated" },
  { id: "pgvector", label: "pgvector", role: "similarity search inside PostgreSQL" },
  { id: "task", label: "@task", role: "work runs off the request path" },
  { id: "csp", label: "CSP", role: "the browser loads only trusted scripts" },
];
