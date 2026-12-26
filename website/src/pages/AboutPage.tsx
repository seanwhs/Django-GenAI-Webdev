import { BASE } from "../lib/api";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold text-[color:var(--teal-dark)]">About the author</h1>
      <div className="mt-6 rounded-2xl border border-[color:var(--line)] bg-white p-6">
        <p className="text-lg leading-relaxed">
          <strong>Sean Wong</strong> is an Enterprise Architect, AI-Native Full-Stack Developer,
          and ACTA-certified Technical Trainer based in Singapore. He works at the intersection
          of agentic AI engineering and cybersecurity operations, designing secure, AI-augmented
          systems for high-stakes environments. Through training in Singapore and regulated
          industries, he helps engineers and technical leaders move from experimental AI pilots
          to resilient production systems.
        </p>
        <p className="mt-4 text-[#3A4245]">
          The course inherits that perspective: every AI feature in StudyForge is built the way
          it would be built for a regulated environment - behind a service layer you can test
          without a live model, with input and output guardrails, explicit cost controls, and an
          honest fallback when the model is unavailable.
        </p>
      </div>

      <h2 className="mt-8 text-2xl font-bold text-[color:var(--teal-dark)]">The ecosystem</h2>
      <ul className="mt-3 space-y-2 text-[#3A4245]">
        <li><strong>Main book</strong> - 15 chapters plus appendices; the reference text.</li>
        <li><strong>Companion Workbook</strong> - 12 labs, 7 pitfall traps, worksheets, worked solutions.</li>
        <li><strong>Tutorial series</strong> - 13 build-along parts with verification commands.</li>
        <li><strong>Training kit</strong> - 22-slide deck with speaker notes, trainer guide, student guide.</li>
        <li><strong>Reference application</strong> - the StudyForge companion (this portal embeds it).</li>
        <li><strong>Learning portal</strong> - the page you are reading, with mastery tracking and the 3D concept game.</li>
      </ul>

      <h2 className="mt-8 text-2xl font-bold text-[color:var(--teal-dark)]">Licensing</h2>
      <p className="mt-3 text-[#3A4245]">
        Source code in <code className="inline">app/</code>, <code className="inline">website/</code>, and{" "}
        <code className="inline">scripts/</code> is licensed under the MIT License. Educational
        prose and media (books, tutorials, guides, figures, cartoons) are additionally licensed
        CC BY-SA 4.0. Third-party packages keep their own licenses; the full inventory lives in{" "}
        <code className="inline">THIRD_PARTY_NOTICES.md</code>, and{" "}
        <a className="text-[color:var(--teal-dark)] underline" href={`${BASE}content/attributions.json`}>
          attributions.json
        </a>{" "}
        covers the generated media. The sample site supplied with the brief was inspected for
        layout ideas only; its scraper artifacts were excluded from this repository.
      </p>
    </main>
  );
}
