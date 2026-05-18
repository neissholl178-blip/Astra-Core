import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useSpring, useTransform } from "motion/react";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import axios from "axios";

/* ─── Area → color mapping ─── */
const AREA_COLORS: Record<string, { hex: string; rgb: string }> = {
  "职业与收入": { hex: "#fcd34d", rgb: "252,211,77" },
  "创造与作品": { hex: "#c4b5fd", rgb: "196,181,253" },
  "关系":       { hex: "#fda4af", rgb: "253,164,175" },
  "自我":       { hex: "#93c5fd", rgb: "147,197,253" },
  "生活":       { hex: "#86efac", rgb: "134,239,172" },
};
const FALLBACK_COLOR = { hex: "#94a3b8", rgb: "148,163,184" };

function getColor(area?: string) {
  return AREA_COLORS[area || ""] || FALLBACK_COLOR;
}

/* ─── Star data ─── */
interface CompStar {
  id: string; name: string; short: string;
  type: "completed_task" | "recurring" | "project";
  count: number; area: string; project?: string;
  completed_at?: string;
  x: number; y: number; size: number;
}

/* ─── Hash for stable positions ─── */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/* ─── Layout: natural scatter across the whole sky ─── */
function scatterStars(items: { id: string; size: number }[]): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  const placed: { x: number; y: number; r: number }[] = [];
  const M = { l: 7, r: 7, t: 15, b: 12 };
  const W = 100 - M.l - M.r;
  const H = 100 - M.t - M.b;

  for (const item of items) {
    const h = hash(item.id);
    let x = M.l + ((h % 997) / 997) * W;
    let y = M.t + (((h >> 10) % 997) / 997) * H;
    const minD = Math.max(4.5, item.size * 1.2);

    for (let att = 0; att < 80; att++) {
      if (!placed.some(p => Math.hypot(p.x - x, p.y - y) < Math.max(minD, p.r * 1.1 + 1.5))) break;
      const angle = att * 2.39996;
      const r = minD * 0.5 * (1 + att * 0.1);
      x = Math.max(M.l, Math.min(100 - M.r, M.l + (((x - M.l + Math.cos(angle) * r) % W + W) % W)));
      y = Math.max(M.t, Math.min(100 - M.b, M.t + (((y - M.t + Math.sin(angle) * r) % H + H) % H)));
      att++;
    }

    pos.set(item.id, { x, y });
    placed.push({ x, y, r: item.size });
  }
  return pos;
}

/* ─── Animated number ─── */
function AnimNum({ value }: { value: number }) {
  const sp = useSpring(0, { stiffness: 60, damping: 18 });
  const d = useTransform(sp, v => Math.round(v));
  useEffect(() => { sp.set(value); }, [value, sp]);
  return <motion.span>{d}</motion.span>;
}

/* ═══════════════════════════════════════════
   Main
   ═══════════════════════════════════════════ */
export default function StarsPage() {
  const [stars, setStars] = useState<CompStar[]>([]);
  const [totalStars, setTotalStars] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CompStar | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setSelected(null); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  /* ─── Load data ─── */
  useEffect(() => {
    axios.get("/api/stars").then(({ data }) => {
      const items: CompStar[] = [];

      for (const t of data.completed_tasks || []) {
        const area = t.area?.name || "未分类";
        items.push({
          id: `ct-${t.id}`, name: t.name, short: t.short_name || t.name.slice(0, 4),
          type: "completed_task", count: 1, area,
          x: 0, y: 0, size: 4, completed_at: t.completed_at, project: t.projects?.[0]?.name,
        });
      }
      for (const r of data.recurring_stars || []) {
        const area = r.area?.name || "未分类";
        items.push({
          id: `rc-${r.id}`, name: r.name, short: r.short_name || r.name.slice(0, 4),
          type: "recurring", count: r.completion_count, area,
          x: 0, y: 0, size: Math.min(10, 4 + r.completion_count * 0.6), project: r.project,
        });
      }
      for (const p of data.completed_projects || []) {
        const area = p.area?.name || "未分类";
        items.push({
          id: `cp-${p.id}`, name: p.name, short: p.name.length > 6 ? p.name.slice(0, 5) : p.name,
          type: "project", count: p.completion_count || 0, area,
          x: 0, y: 0, size: 12, completed_at: p.completed_at,
        });
      }

      const posMap = scatterStars(items.map(s => ({ id: s.id, size: s.size })));
      items.forEach(s => {
        const p = posMap.get(s.id);
        if (p) { s.x = p.x; s.y = p.y; }
      });

      setStars(items);
      setTotalStars(data.total_stars || 0);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  /* ─── Canvas: constellation lines between nearby same-area stars ─── */
  useEffect(() => {
    if (stars.length < 2) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let animId: number;
    let time = 0;

    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    window.addEventListener("resize", resize);
    resize();

    // Pre-compute edges: connect same-area stars within distance threshold
    const MAX_DIST_PX = 280;
    const edges: { a: CompStar; b: CompStar }[] = [];
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        if (stars[i].area !== stars[j].area) continue;
        const ax = (stars[i].x / 100) * canvas.width;
        const ay = (stars[i].y / 100) * canvas.height;
        const bx = (stars[j].x / 100) * canvas.width;
        const by = (stars[j].y / 100) * canvas.height;
        if (Math.hypot(ax - bx, ay - by) < MAX_DIST_PX) {
          edges.push({ a: stars[i], b: stars[j] });
        }
      }
    }

    const render = () => {
      time += 0.006;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      edges.forEach((e, idx) => {
        const color = getColor(e.a.area);
        const ax = (e.a.x / 100) * canvas.width;
        const ay = (e.a.y / 100) * canvas.height;
        const bx = (e.b.x / 100) * canvas.width;
        const by = (e.b.y / 100) * canvas.height;

        // Subtle line
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.strokeStyle = `rgba(${color.rgb},0.06)`;
        ctx.lineWidth = 0.5;
        ctx.stroke();

        // Flowing light particle
        const t = (Math.sin(time * 0.8 + idx * 1.7) + 1) / 2;
        const fx = ax + (bx - ax) * t;
        const fy = ay + (by - ay) * t;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color.rgb},0.25)`;
        ctx.fill();
      });

      animId = requestAnimationFrame(render);
    };
    render();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animId);
    };
  }, [stars]);

  /* ─── Loading ─── */
  if (loading) {
    return (
      <div className="absolute inset-0 flex items-center justify-center z-20">
        {Array.from({ length: 5 }).map((_, i) => (
          <motion.div key={i}
            animate={{ opacity: [0.06, 0.2, 0.06], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 2 + i * 0.3, repeat: Infinity, delay: i * 0.2 }}
            className="absolute rounded-full"
            style={{
              width: 8 + Math.random() * 10, height: 8 + Math.random() * 10,
              background: Object.values(AREA_COLORS)[i % 5]?.hex,
              left: `${22 + (i * 13) % 56}%`, top: `${28 + (i * 11) % 44}%`,
            }} />
        ))}
        <motion.p animate={{ opacity: [0.2, 0.5, 0.2] }} transition={{ duration: 2.5, repeat: Infinity }}
          className="text-slate-600 text-[11px] tracking-[0.4em] font-mono uppercase">mapping stars</motion.p>
      </div>
    );
  }

  /* ─── Empty state ─── */
  if (stars.length === 0) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center z-20 gap-5">
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="text-slate-500 text-sm tracking-[0.2em]">天空还是空的</motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
          className="text-slate-600 text-xs tracking-wider">完成池子里的任务，星星会出现在这里</motion.p>
      </div>
    );
  }

  return (
    <>
      <canvas ref={canvasRef} className="fixed inset-0 z-10 pointer-events-none" />

      {/* ─── Area legend ─── */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}
        className="absolute top-[72px] left-12 z-30 flex items-center gap-4 flex-wrap">
        {Object.entries(AREA_COLORS).map(([area, color]) => {
          if (!stars.some(s => s.area === area)) return null;
          return (
            <div key={area} className="flex items-center gap-1.5">
              <div className="w-[6px] h-[6px] rounded-full"
                style={{ background: color.hex, boxShadow: `0 0 6px ${color.hex}55` }} />
              <span className="text-[10px] text-slate-500 tracking-wider">{area}</span>
            </div>
          );
        })}
      </motion.div>

      {/* ─── Stars ─── */}
      <div className="absolute inset-0 z-20">
        {stars.map((star, i) => {
          const color = getColor(star.area);
          const orbPx = star.size * 2;

          return (
            <motion.div key={star.id}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.03, type: "spring", stiffness: 200, damping: 22 }}
              className="absolute group cursor-pointer"
              style={{ left: `${star.x}%`, top: `${star.y}%` }}
              onClick={() => setSelected(star)}
              onMouseEnter={() => setHoveredId(star.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              {/* Outer pulse */}
              <motion.div
                animate={{ scale: [1, 2.2, 1], opacity: [0.15, 0, 0.15] }}
                transition={{ duration: 5 + Math.random() * 2, repeat: Infinity, delay: Math.random() * 3 }}
                className="absolute rounded-full"
                style={{
                  width: orbPx * 2.5, height: orbPx * 2.5,
                  border: `1px solid ${color.hex}`,
                  transform: "translate(-50%, -50%)",
                }}
              />

              {/* Orb */}
              <motion.div
                animate={{ scale: [1, 1.12, 1], opacity: [0.8, 1, 0.8] }}
                transition={{ duration: 3.5 + Math.random() * 2, repeat: Infinity, delay: Math.random() * 2, ease: "easeInOut" }}
                className="rounded-full transition-transform duration-500 group-hover:scale-[1.4]"
                style={{
                  width: orbPx, height: orbPx,
                  background: `radial-gradient(circle at 38% 35%, rgba(255,255,255,0.95), ${color.hex} 60%)`,
                  boxShadow: `0 0 ${orbPx * 1.5}px rgba(${color.rgb},0.5), 0 0 ${orbPx * 3}px rgba(${color.rgb},0.15)`,
                  transform: "translate(-50%, -50%)",
                }}
              />

              {/* Hover tooltip */}
              <AnimatePresence>
                {hoveredId === star.id && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.92 }}
                    transition={{ type: "spring", stiffness: 400, damping: 22 }}
                    className="absolute top-full mt-4 left-1/2 -translate-x-1/2 whitespace-nowrap z-50 pointer-events-none"
                  >
                    <div className="bg-slate-900/90 backdrop-blur-xl border border-white/[0.06] rounded-xl px-4 py-2 text-center shadow-[0_8px_32px_rgba(0,0,0,0.6)]">
                      <p className="text-[11px] text-slate-200 tracking-wide">{star.short}</p>
                      {star.type === "recurring" && (
                        <p className="text-[10px] font-mono mt-0.5" style={{ color: color.hex }}>×{star.count}</p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* ─── Total ─── */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, type: "spring" }}
        className="fixed bottom-8 left-0 right-0 text-center z-30 pointer-events-none">
        <p className="text-[13px] font-mono text-slate-500/70 tracking-[0.35em]">
          <AnimNum value={totalStars} /> ★
        </p>
      </motion.div>

      {/* ─── Detail modal ─── */}
      <AnimatePresence>
        {selected && (() => {
          const color = getColor(selected.area);
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-950/85 backdrop-blur-2xl cursor-pointer"
                onClick={() => setSelected(null)} />
              <motion.div
                initial={{ opacity: 0, scale: 0.85, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.85, y: 16 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className="relative z-10 w-[360px] p-10 bg-slate-900/70 backdrop-blur-3xl border rounded-[2rem] flex flex-col items-center text-center shadow-[0_0_120px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.04)]"
                style={{ borderColor: `rgba(${color.rgb},0.15)` }}
              >
                <button onClick={() => setSelected(null)}
                  className="absolute top-5 right-5 text-slate-600 hover:text-slate-300 transition-colors p-2 rounded-full hover:bg-white/[0.04]">
                  <X size={16} />
                </button>

                {/* Star orb preview */}
                <motion.div
                  animate={{ scale: [1, 1.1, 1], opacity: [0.85, 1, 0.85] }}
                  transition={{ duration: 3, repeat: Infinity }}
                  className="rounded-full mb-7"
                  style={{
                    width: selected.size * 4, height: selected.size * 4,
                    background: `radial-gradient(circle at 38% 35%, rgba(255,255,255,0.9), ${color.hex} 60%)`,
                    boxShadow: `0 0 ${selected.size * 4}px rgba(${color.rgb},0.4), 0 0 ${selected.size * 8}px rgba(${color.rgb},0.15)`,
                  }} />

                <p className="text-[10px] font-mono tracking-[0.3em] uppercase text-slate-500 mb-2">{selected.area}</p>
                {selected.project && <p className="text-[11px] text-slate-500/60 mb-3">{selected.project}</p>}
                <h2 className="text-lg font-light text-slate-100 leading-relaxed mb-3">{selected.name}</h2>

                {selected.type === "recurring" && (
                  <p className="text-sm font-mono" style={{ color: color.hex }}>×{selected.count}</p>
                )}
                {selected.completed_at && (
                  <p className="text-[10px] text-slate-600 mt-3 font-mono tracking-wider">
                    {new Date(selected.completed_at).toLocaleDateString("zh-CN")}
                  </p>
                )}
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </>
  );
}
