import { BASE } from "../lib/api";

const FILES = [
  {
    path: "main-book.pdf",
    label: "Main book (PDF)",
    detail: "The full 15-chapter book with deep-dive sections, figures, and appendices.",
  },
  {
    path: "main-book.docx",
    label: "Main book (Word)",
    detail: "Editable Word edition - regenerate the TOC with right-click, Update Field.",
  },
  {
    path: "companion-workbook.pdf",
    label: "Companion Workbook (PDF)",
    detail: "12 labs, 7 pitfall traps, worksheets, and complete worked solutions.",
  },
  {
    path: "companion-workbook.docx",
    label: "Companion Workbook (Word)",
    detail: "Editable workbook edition for trainers who adapt the labs.",
  },
  {
    path: "slide-deck.pdf",
    label: "Trainer slide deck (PDF)",
    detail: "22 slides; the pptx carries the full speaker scripts as notes.",
  },
  {
    path: "slide-deck.pptx",
    label: "Trainer slide deck (PowerPoint)",
    detail: "Editable deck with speaker notes and lab cues on every slide.",
  },
  {
    path: "trainer-guide.pdf",
    label: "Trainer guide (PDF)",
    detail: "Timetable, demo scripts, misconceptions matrix, troubleshooting, rubrics.",
  },
  {
    path: "trainer-guide.docx",
    label: "Trainer guide (Word)",
    detail: "Editable facilitator guide for cohort and workshop variants.",
  },
  {
    path: "student-guide.pdf",
    label: "Student guide (PDF)",
    detail: "Prep checklist, weekly summaries, checkpoints, glossary, action plan.",
  },
  {
    path: "student-guide.docx",
    label: "Student guide (Word)",
    detail: "Editable student companion for your cohort.",
  },
];

export default function DownloadsPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-3xl font-bold text-[color:var(--teal-dark)]">Downloads</h1>
      <p className="mt-2 text-[#3A4245]">
        Every artifact below ships in the repository under <code className="inline">books/</code> and{" "}
        <code className="inline">training/</code>. Code is MIT-licensed; prose and media are
        CC BY-SA 4.0 - you may reuse and adapt with attribution.
      </p>
      <ul className="mt-6 space-y-3">
        {FILES.map((file) => (
          <li key={file.path} className="rounded-xl border border-[color:var(--line)] bg-white p-4">
            <a
              href={`${BASE}content/${file.path}`}
              className="text-lg font-semibold text-[color:var(--teal-dark)] hover:underline"
              download
            >
              {file.label}
            </a>
            <p className="mt-1 text-sm text-[#3A4245]">{file.detail}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:#5E6B73]">
        These links serve the copies in <code className="inline">website/public/content/</code>. The
        portal build copies them verbatim, so what you download is exactly what the repository
        contains.
      </p>
    </main>
  );
}
