import { HashRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { DeepSpaceBackground } from "./components/DeepSpaceBackground";
import { Nav } from "./components/Nav";
import PoolPage from "./pages/PoolPage";
import GoalsPage from "./pages/GoalsPage";
import StarsPage from "./pages/StarsPage";

const PAGE_TITLES: Record<string, string> = {
  "/": "池子 — Astra Core",
  "/goals": "目标 — Astra Core",
  "/stars": "繁星 — Astra Core",
};

function AnimatedRoutes() {
  const location = useLocation();

  useEffect(() => {
    document.title = PAGE_TITLES[location.pathname] || "Astra Core";
  }, [location.pathname]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") {
        document.dispatchEvent(new CustomEvent("astra:escape"));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0"
      >
        <Routes location={location}>
          <Route path="/" element={<PoolPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/stars" element={<StarsPage />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <HashRouter>
      <div className="fixed inset-0 overflow-hidden text-slate-200 font-sans selection:bg-slate-700/50">
        <DeepSpaceBackground />
        <Nav />
        <AnimatedRoutes />
      </div>
    </HashRouter>
  );
}
