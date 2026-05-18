import { Link, useLocation, useNavigate } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "../../lib/utils";
import { useEffect } from "react";

const links = [
  { to: "/", label: "池子", key: "1" },
  { to: "/goals", label: "目标", key: "2" },
  { to: "/stars", label: "繁星", key: "3" },
];

export function Nav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Keyboard nav: 1/2/3
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const link = links.find((l) => l.key === e.key);
      if (link) navigate(link.to);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate]);

  return (
    <nav className="absolute top-0 left-0 right-0 flex items-center justify-between px-12 py-7 z-40">
      <Link to="/"
        className="text-lg font-medium tracking-wide text-slate-400 hover:text-slate-200 transition-colors duration-500 flex items-center gap-2.5"
      >
        <motion.div whileHover={{ rotate: 180 }} transition={{ duration: 0.6, type: "spring" }}>
          <Sparkles className="text-amber-200/70" size={16} />
        </motion.div>
        <span className="font-mono text-sm tracking-[0.15em]">ASTRA CORE</span>
      </Link>

      <div className="flex items-center gap-1">
        {links.map((l) => {
          const active = pathname === l.to;
          return (
            <Link key={l.to} to={l.to}
              className="relative px-4 py-2 rounded-lg group"
            >
              {active && (
                <motion.div
                  layoutId="nav-active"
                  className="absolute inset-0 bg-white/[0.04] border border-white/[0.06] rounded-lg"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              <span className={cn(
                "relative text-sm tracking-widest transition-colors duration-300",
                active ? "text-slate-200" : "text-slate-600 group-hover:text-slate-400"
              )}>
                {l.label}
              </span>
              <span className={cn(
                "relative ml-2 text-[10px] font-mono transition-colors duration-300",
                active ? "text-slate-500" : "text-slate-800 group-hover:text-slate-700"
              )}>
                {l.key}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
