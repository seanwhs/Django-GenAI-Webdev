import { Link, NavLink, Route, Routes } from "react-router-dom";
import ReaderPage from "./pages/ReaderPage";
import TutorialsPage from "./pages/TutorialsPage";
import HomePage from "./pages/HomePage";
import DownloadsPage from "./pages/DownloadsPage";
import QuizPage from "./pages/QuizPage";
import MasteryPage from "./pages/MasteryPage";
import UploadPage from "./pages/UploadPage";
import LiveDemoPage from "./pages/LiveDemoPage";
import GamePage from "./pages/GamePage";
import AboutPage from "./pages/AboutPage";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/read", label: "Reader" },
  { to: "/tutorials", label: "Tutorials" },
  { to: "/downloads", label: "Downloads" },
  { to: "/live-demo", label: "Live demo" },
  { to: "/game", label: "3D game" },
  { to: "/quiz", label: "Quizzes" },
  { to: "/mastery", label: "Mastery" },
  { to: "/upload", label: "Library" },
  { to: "/about", label: "About" },
];

function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-3xl font-bold text-[color:var(--teal-dark)]">Page not found</h1>
      <p className="mt-3 text-[color:#5E6B73]">
        The route you followed does not exist. The reader, downloads, and the live demo
        are one click away.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-lg bg-[color:var(--teal)] px-5 py-2.5 font-semibold text-white"
      >
        Back to home
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-20 border-b border-[color:var(--line)] bg-[color:var(--paper)]/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
          <Link to="/" className="font-bold text-[color:var(--teal-dark)]">
            AI-Native Web Development with Django
          </Link>
          <span className="rounded-full border border-[color:var(--orange)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#8a4413]">
            Draft Edition
          </span>
          <ul className="ml-auto flex flex-wrap gap-1 text-sm">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    `rounded-lg px-2.5 py-1.5 ${
                      isActive
                        ? "bg-[color:var(--teal)] text-white"
                        : "text-[color:#3A4245] hover:bg-[#EAF3F1]"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/read" element={<ReaderPage />} />
        <Route path="/read/:docId" element={<ReaderPage />} />
        <Route path="/read/:docId/:chapterId" element={<ReaderPage />} />
        <Route path="/tutorials" element={<TutorialsPage />} />
        <Route path="/tutorials/:partId" element={<TutorialsPage />} />
        <Route path="/downloads" element={<DownloadsPage />} />
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/mastery" element={<MasteryPage />} />
        <Route path="/upload" element={<UploadPage />} />
        <Route path="/live-demo" element={<LiveDemoPage />} />
        <Route path="/game" element={<GamePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>

      <footer className="no-print mx-auto max-w-6xl px-4 py-8 text-xs text-[color:#5E6B73]">
        AI-Native Web Development with Django - Draft Edition. Code: MIT; prose and media:
        CC BY-SA 4.0. Author: Sean Wong (Enterprise Architect, ACTA-certified Technical Trainer,
        Singapore). Third-party licenses: THIRD_PARTY_NOTICES.md.
      </footer>
    </div>
  );
}
