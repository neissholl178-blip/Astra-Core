import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence, useSpring, useTransform } from "motion/react";
import { X, Check, Plus, Snowflake, Filter } from "lucide-react";
import { cn } from "../../lib/utils";
import axios from "axios";

/* ─── Types ─── */
interface StarNode {
  id: string;
  kind: "task" | "project";
  short: string;
  name: string;
  type: "one_time" | "recurring" | "project";
  status: "active" | "frozen" | "in_progress";
  count: number;
  x: number;
  y: number;
  area?: string;
  project?: string;
  tags?: { energy?: string; type?: string; scene?: string };
}

/* ─── Stable hash ─── */
function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = ((h << 5) - h + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/* ─── Layout: all items in ONE pool, no separation ─── */
function layoutPool(items: { id: string }[]): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  const placed: { x: number; y: number }[] = [];
  const M = { l: 10, r: 10, t: 16, b: 10 };
  const W = 100 - M.l - M.r;
  const H = 100 - M.t - M.b;
  const MIN_DIST = 12;

  for (const item of items) {
    const h = hashId(item.id);
    let x = M.l + ((h % 997) / 997) * W;
    let y = M.t + (((h >> 10) % 997) / 997) * H;
    // spiral collision avoidance
    for (let att = 0; att < 60; att++) {
      if (!placed.some(p => Math.hypot(p.x - x, p.y - y) < MIN_DIST)) break;
      const angle = att * 2.39996; // golden angle
      const r = MIN_DIST * 0.55 * (1 + att * 0.13);
      x = M.l + (((x - M.l + Math.cos(angle) * r) % W + W) % W);
      y = M.t + (((y - M.t + Math.sin(angle) * r) % H + H) % H);
    }
    pos.set(item.id, { x, y });
    placed.push({ x, y });
  }
  return pos;
}

/* ─── Tag system ─── */
const TAG_LABELS: Record<string, Record<string, string>> = {
  energy: { light: "轻", heavy: "重" },
  type: { learn: "学习", create: "创造", hands_on: "动手" },
  scene: { computer: "电脑前", outdoor: "户外", anytime: "随时" },
};

/* ─── Map API → StarNodes ─── */
function mapPoolToStars(pool: any): StarNode[] {
  const all: { id: string }[] = [];
  const nodes: Omit<StarNode, "x" | "y">[] = [];

  for (const t of pool.tasks || []) {
    const id = `t-${t.id}`;
    all.push({ id });
    nodes.push({
      id, kind: "task",
      short: t.short_name || t.name.slice(0, 4),
      name: t.name,
      type: t.type === "recurring" ? "recurring" : "one_time",
      status: "active",
      count: t.completion_count || 0,
      area: t.area?.name,
      project: t.projects?.[0]?.name,
      tags: t.tags,
    });
  }
  for (const p of pool.in_progress_projects || []) {
    const id = `p-${p.id}`;
    all.push({ id });
    nodes.push({
      id, kind: "project",
      short: p.name.length > 6 ? p.name.slice(0, 5) : p.name,
      name: p.name,
      type: "project",
      status: "in_progress",
      count: p.completion_count || 0,
      area: p.area?.name,
    });
  }
  for (const p of pool.frozen_projects || []) {
    const id = `f-${p.id}`;
    all.push({ id });
    nodes.push({
      id, kind: "project",
      short: p.name.length > 6 ? p.name.slice(0, 5) : p.name,
      name: p.name,
      type: "project",
      status: "frozen",
      count: 0,
      area: p.area?.name,
    });
  }

  const posMap = layoutPool(all);
  return nodes.map(n => ({ ...n, ...(posMap.get(n.id) || { x: 50, y: 50 }) }));
}

/* ─── Visual config per star type ─── */
function getStarStyle(star: StarNode) {
  if (star.status === "frozen") return {
    orbClass: "w-[14px] h-[14px]",
    gradient: "radial-gradient(circle at 38% 35%, #e0f2fe, #7dd3fc 50%, #38bdf8)",
    shadow: "0 0 16px rgba(125,211,252,0.5), 0 0 40px rgba(56,189,248,0.15)",
    hoverShadow: "0 0 28px rgba(125,211,252,0.7), 0 0 60px rgba(56,189,248,0.25)",
    labelColor: "text-sky-300/70",
    labelHover: "group-hover:text-sky-200/90",
    ringColor: "rgba(125,211,252,0.2)",
  };
  if (star.type === "recurring" || star.type === "project") return {
    orbClass: "w-[18px] h-[18px]",
    gradient: "radial-gradient(circle at 38% 35%, #ffffff, #a5f3fc 40%, #22d3ee 80%)",
    shadow: "0 0 20px rgba(34,211,238,0.6), 0 0 50px rgba(34,211,238,0.15)",
    hoverShadow: "0 0 36px rgba(34,211,238,0.8), 0 0 80px rgba(34,211,238,0.3)",
    labelColor: "text-slate-300/70",
    labelHover: "group-hover:text-slate-100",
    ringColor: "rgba(34,211,238,0.15)",
  };
  return { // one_time
    orbClass: "w-[15px] h-[15px]",
    gradient: "radial-gradient(circle at 38% 35%, #ffffff, #fde68a 40%, #fbbf24 80%)",
    shadow: "0 0 18px rgba(251,191,36,0.6), 0 0 45px rgba(251,191,36,0.15)",
    hoverShadow: "0 0 32px rgba(251,191,36,0.8), 0 0 70px rgba(251,191,36,0.3)",
    labelColor: "text-slate-300/70",
    labelHover: "group-hover:text-slate-100",
    ringColor: "rgba(253,230,138,0.15)",
  };
}

/* ─── Animated counter ─── */
function AnimCount({ value }: { value: number }) {
  const sp = useSpring(value, { stiffness: 120, damping: 20 });
  const d = useTransform(sp, v => Math.round(v));
  useEffect(() => { sp.set(value); }, [value, sp]);
  return <motion.span>{d}</motion.span>;
}

/* ─── Particles on completion ─── */
function Burst({ x, y, color }: { x: number; y: number; color: string }) {
  const pts = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 50 + Math.random() * 90;
    return { id: i, tx: Math.cos(a) * dist, ty: Math.sin(a) * dist - 40, s: 2 + Math.random() * 3 };
  });
  return (
    <div className="fixed pointer-events-none z-[60]" style={{ left: x, top: y }}>
      {pts.map(p => (
        <motion.div key={p.id}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.tx, y: p.ty, opacity: 0, scale: 0 }}
          transition={{ duration: 0.7 + Math.random() * 0.4, ease: "easeOut" }}
          className="absolute rounded-full"
          style={{ width: p.s, height: p.s, background: color, boxShadow: `0 0 ${p.s * 4}px ${color}` }}
        />
      ))}
    </div>
  );
}

/* ─── Loading skeleton ─── */
function PoolSkeleton() {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center">
      {Array.from({ length: 7 }).map((_, i) => (
        <motion.div key={i}
          animate={{ opacity: [0.04, 0.14, 0.04], scale: [0.85, 1.15, 0.85] }}
          transition={{ duration: 2 + i * 0.3, repeat: Infinity, delay: i * 0.15 }}
          className="absolute rounded-full"
          style={{
            width: 10 + Math.random() * 8, height: 10 + Math.random() * 8,
            background: "rgba(148,163,184,0.3)",
            left: `${18 + (i * 11) % 64}%`, top: `${22 + (i * 13) % 56}%`,
          }}
        />
      ))}
      <motion.p animate={{ opacity: [0.2, 0.5, 0.2] }} transition={{ duration: 2.5, repeat: Infinity }}
        className="text-slate-600 text-[11px] tracking-[0.4em] font-mono uppercase">loading</motion.p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════ */
export default function PoolPage() {
  const [stars, setStars] = useState<StarNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bursts, setBursts] = useState<{ id: string; x: number; y: number; color: string }[]>([]);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = stars.find(s => s.id === selectedId);

  /* ─── Data loading ─── */
  const loadPool = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/pool");
      setStars(mapPoolToStars(data));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadPool(); }, [loadPool]);

  /* ─── Keyboard: Esc to close ─── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setSelectedId(null); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  /* ─── Burst particles ─── */
  const fireBurst = (color: string) => {
    const id = Math.random().toString();
    setBursts(p => [...p, { id, x: window.innerWidth / 2, y: window.innerHeight / 2, color }]);
    setTimeout(() => setBursts(p => p.filter(b => b.id !== id)), 2000);
  };

  /* ─── Complete action ─── */
  const handleAction = async (star: StarNode) => {
    const burstColor = star.type === "one_time" ? "#fde68a" : "#a5f3fc";
    fireBurst(burstColor);
    try {
      if (star.kind === "task") {
        const numId = star.id.replace("t-", "");
        const { data } = await axios.post(`/api/tasks/${numId}/complete`);
        if (star.type === "one_time") {
          setStars(prev => prev.filter(s => s.id !== star.id));
          setSelectedId(null);
          if (data.unlocked_tasks?.length) {
            setTimeout(() => {
              setStars(prev => {
                const newNodes = data.unlocked_tasks.map((t: any) => ({
                  id: `t-${t.id}`, kind: "task" as const,
                  short: t.short_name || t.name.slice(0, 4),
                  name: t.name,
                  type: (t.type === "recurring" ? "recurring" : "one_time") as any,
                  status: "active" as const,
                  count: t.completion_count || 0,
                  area: t.area?.name, project: t.projects?.[0]?.name, tags: t.tags,
                }));
                const allItems = [...prev, ...newNodes].map(s => ({ id: s.id }));
                const posMap = layoutPool(allItems);
                return [...prev, ...newNodes].map(s => ({ ...s, ...(posMap.get(s.id) || { x: 50, y: 50 }) }));
              });
            }, 700);
          }
        } else {
          setStars(prev => prev.map(s => s.id === star.id ? { ...s, count: s.count + 1 } : s));
        }
      } else {
        const numId = star.id.replace("p-", "");
        await axios.post(`/api/projects/${numId}/complete`);
        setStars(prev => prev.map(s => s.id === star.id ? { ...s, count: s.count + 1 } : s));
      }
    } catch (e) { console.error(e); }
  };

  /* ─── Filter logic (FIXED: untagged → visible) ─── */
  const allTags = new Set<string>();
  stars.forEach(s => {
    if (s.tags) Object.entries(s.tags).forEach(([d, v]) => {
      if (v && TAG_LABELS[d]?.[v]) allTags.add(`${d}:${v}`);
    });
  });

  const isVisible = (star: StarNode) => {
    if (!activeFilter) return true;
    // projects & frozen always visible under any filter
    if (star.kind === "project") return true;
    const [dim, val] = activeFilter.split(":");
    const tagVal = star.tags?.[dim as keyof typeof star.tags];
    if (!tagVal) return true; // no tag in this dimension → don't hide
    return tagVal === val;
  };

  if (loading) return <PoolSkeleton />;

  return (
    <>
      {/* ─── Filter bar ─── */}
      {allTags.size > 0 && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, type: "spring", stiffness: 300, damping: 25 }}
          className="absolute top-[72px] left-12 z-30 flex items-center gap-1 flex-wrap">
          <Filter size={11} className="text-slate-600 mr-1.5" />
          {Array.from(allTags).map(tag => {
            const [d, v] = tag.split(":");
            const label = TAG_LABELS[d]?.[v] || v;
            const active = activeFilter === tag;
            return (
              <button key={tag} onClick={() => setActiveFilter(active ? null : tag)}
                className={cn(
                  "relative px-3 py-1 rounded-full text-[11px] tracking-wider transition-all duration-300",
                  active
                    ? "text-slate-100 bg-white/[0.07] border border-white/[0.1]"
                    : "text-slate-500 border border-transparent hover:text-slate-300 hover:bg-white/[0.03]"
                )}>
                {label}
              </button>
            );
          })}
          <AnimatePresence>
            {activeFilter && (
              <motion.button initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                onClick={() => setActiveFilter(null)}
                className="text-[10px] text-slate-600 hover:text-slate-400 ml-1.5 transition-colors tracking-wider">
                清除
              </motion.button>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* ─── Stars field ─── */}
      <div ref={containerRef} className="absolute inset-0 z-20 pointer-events-none">
        <AnimatePresence>
          {stars.map((star, i) => {
            if (selectedId === star.id) return null;
            const vis = isVisible(star);
            const style = getStarStyle(star);
            const isFrozen = star.status === "frozen";

            return (
              <motion.div key={star.id} layoutId={star.id}
                drag={!isFrozen && vis}
                dragConstraints={containerRef}
                dragElastic={0.06}
                dragMomentum={false}
                initial={{ opacity: 0, scale: 0 }}
                animate={{
                  opacity: vis ? 1 : 0.06,
                  scale: vis ? 1 : 0.4,
                  filter: vis ? "blur(0px)" : "blur(3px)",
                }}
                exit={{ opacity: 0, scale: 0, y: -60, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } }}
                transition={{ delay: i * 0.025, type: "spring", stiffness: 280, damping: 26 }}
                className={cn("absolute flex flex-col items-center group pointer-events-auto", vis ? "cursor-pointer" : "cursor-default")}
                style={{ left: `${star.x}%`, top: `${star.y}%` }}
                onClick={() => { if (vis) setSelectedId(star.id); }}
              >
                {/* Hover ring */}
                <motion.div
                  className="absolute rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700"
                  animate={{ scale: [1, 1.6, 1] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  style={{ width: 44, height: 44, border: `1px solid ${style.ringColor}` }}
                />

                {/* Orb with radial gradient */}
                <motion.div
                  animate={!isFrozen ? { scale: [1, 1.08, 1] } : {}}
                  transition={{ duration: 4 + Math.random() * 2, repeat: Infinity, delay: Math.random() * 3, ease: "easeInOut" }}
                  className={cn("rounded-full transition-shadow duration-500", style.orbClass)}
                  style={{
                    background: style.gradient,
                    boxShadow: style.shadow,
                  }}
                  whileHover={{ boxShadow: style.hoverShadow, scale: 1.35 }}
                />

                {/* Label */}
                <span className={cn(
                  "text-[11px] font-medium tracking-wider absolute top-full mt-3 whitespace-nowrap pointer-events-none select-none",
                  "transition-all duration-500 drop-shadow-[0_0_8px_rgba(0,0,0,0.8)]",
                  style.labelColor, style.labelHover,
                  "group-hover:tracking-[0.18em]"
                )}>
                  {isFrozen && <Snowflake size={8} className="inline mr-1 mb-px opacity-60" />}
                  {star.short}
                </span>

                {/* Recurring count badge */}
                {star.type === "recurring" && star.count > 0 && (
                  <span className="absolute -top-2 -right-3 text-[9px] font-mono text-cyan-300/60 pointer-events-none select-none">
                    ×{star.count}
                  </span>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* ─── Detail Modal ─── */}
      <AnimatePresence>
        {selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-0 bg-slate-950/85 backdrop-blur-2xl cursor-pointer"
              onClick={() => setSelectedId(null)} />

            {/* Card */}
            <motion.div layoutId={selected.id}
              className={cn(
                "relative z-10 w-[380px] p-10 backdrop-blur-3xl overflow-hidden",
                "flex flex-col items-center text-center rounded-[2rem]",
                "shadow-[0_0_120px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.04)]",
                selected.status === "frozen"
                  ? "bg-slate-900/70 border border-sky-400/15"
                  : selected.type === "one_time"
                  ? "bg-slate-900/70 border border-amber-400/15"
                  : "bg-slate-900/70 border border-cyan-400/15"
              )}>
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }} transition={{ delay: 0.1, type: "spring", stiffness: 300, damping: 25 }}
                className="w-full flex flex-col items-center">

                {/* Close */}
                <button onClick={() => setSelectedId(null)}
                  className="absolute top-5 right-5 text-slate-600 hover:text-slate-300 transition-colors p-2 rounded-full hover:bg-white/[0.04]">
                  <X size={16} />
                </button>

                {/* Header */}
                <p className="text-[10px] font-mono tracking-[0.3em] uppercase text-slate-500 mb-2">
                  {selected.area || ""}
                </p>
                {selected.project && (
                  <p className="text-[11px] text-slate-500/70 mb-3">{selected.project}</p>
                )}
                <h2 className="text-lg font-light text-slate-100 leading-relaxed mb-6">{selected.name}</h2>

                {/* Tags */}
                {selected.tags && (
                  <div className="flex gap-1.5 mb-7">
                    {Object.entries(selected.tags).map(([d, v]) => {
                      if (!v || !TAG_LABELS[d]?.[v]) return null;
                      return (
                        <span key={d} className="text-[10px] px-3 py-1 rounded-full border border-slate-700/50 text-slate-400 tracking-wider">
                          {TAG_LABELS[d][v]}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Frozen state: no button */}
                {selected.status === "frozen" ? (
                  <div className="flex flex-col items-center gap-3 py-2">
                    <div className="flex items-center gap-2 text-sky-300/70">
                      <Snowflake size={14} />
                      <span className="text-sm tracking-wider">冻结中</span>
                    </div>
                    <p className="text-[11px] text-slate-600 tracking-wide">时机未到，先做别的</p>
                  </div>
                ) : (
                  /* Action button */
                  <motion.button onClick={() => handleAction(selected)}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className={cn(
                      "relative px-10 py-3 rounded-full transition-all duration-500 w-full max-w-[200px]",
                      selected.type === "one_time"
                        ? "bg-amber-400/8 text-amber-200 hover:bg-amber-400/15 border border-amber-400/20 hover:shadow-[0_0_30px_rgba(251,191,36,0.15)]"
                        : "bg-cyan-400/8 text-cyan-200 hover:bg-cyan-400/15 border border-cyan-400/20 hover:shadow-[0_0_30px_rgba(34,211,238,0.15)]"
                    )}>
                    <span className="flex items-center justify-center gap-2 text-sm tracking-wide">
                      {selected.type === "one_time"
                        ? <><Check size={15} /> 完成</>
                        : <><Plus size={15} /> +1 (<AnimCount value={selected.count} />)</>}
                    </span>
                  </motion.button>
                )}
              </motion.div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ─── Bursts ─── */}
      {bursts.map(b => <Burst key={b.id} x={b.x} y={b.y} color={b.color} />)}
    </>
  );
}
