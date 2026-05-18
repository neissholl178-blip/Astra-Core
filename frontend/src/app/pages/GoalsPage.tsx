import { useState, useEffect } from "react";
import { motion, AnimatePresence, useSpring, useTransform } from "motion/react";
import { ChevronRight, Star, Snowflake, Zap, Check } from "lucide-react";
import { cn } from "../../lib/utils";
import axios from "axios";

const AREA_GLOW: Record<string, string> = {
  "职业与收入": "rgba(255,215,0,0.15)",
  "创造与作品": "rgba(179,136,255,0.15)",
  "关系": "rgba(255,136,170,0.15)",
  "自我": "rgba(136,204,255,0.15)",
  "生活": "rgba(136,255,170,0.15)",
};
const AREA_COLOR: Record<string, string> = {
  "职业与收入": "text-amber-400/70",
  "创造与作品": "text-purple-400/70",
  "关系": "text-pink-400/70",
  "自我": "text-sky-400/70",
  "生活": "text-emerald-400/70",
};

function AnimNum({ value }: { value: number }) {
  const spring = useSpring(0, { stiffness: 80, damping: 20 });
  const display = useTransform(spring, v => Math.round(v));
  useEffect(() => { spring.set(value); }, [value, spring]);
  return <motion.span>{display}</motion.span>;
}

interface GoalsData {
  vision: { content: string } | null;
  areas: any[];
}

export default function GoalsPage() {
  const [data, setData] = useState<GoalsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedAreas, setExpandedAreas] = useState<Set<number>>(new Set());
  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(new Set());

  useEffect(() => {
    axios.get("/api/goals").then(({ data }) => {
      setData(data);
      if (data.areas?.length) setExpandedAreas(new Set([data.areas[0].id]));
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const handler = () => { setExpandedAreas(new Set()); setExpandedProjects(new Set()); };
    document.addEventListener("astra:escape", handler);
    return () => document.removeEventListener("astra:escape", handler);
  }, []);

  const toggle = (set: Set<number>, id: number, setter: Function) => {
    const next = new Set(set); next.has(id) ? next.delete(id) : next.add(id); setter(next);
  };

  if (loading) {
    return (
      <div className="absolute inset-0 flex items-center justify-center z-20">
        <div className="w-full max-w-2xl px-8 space-y-4">
          {[1,2,3,4,5].map(i => (
            <motion.div key={i} animate={{ opacity: [0.03, 0.06, 0.03] }}
              transition={{ duration: 2, repeat: Infinity, delay: i * 0.15 }}
              className="h-14 rounded-2xl bg-slate-500/5" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;
  const totalStars = data.areas.reduce((s: number, a: any) => s + a.completion_count, 0);

  return (
    <div className="absolute inset-0 z-20 overflow-y-auto scrollbar-thin">
      <div className="max-w-2xl mx-auto px-8 pt-28 pb-20">

        {/* Vision */}
        {data.vision && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 25 }}
            className="mb-14 text-center">
            <motion.div animate={{ rotate: [0, 5, -5, 0] }} transition={{ duration: 8, repeat: Infinity }}>
              <Star size={14} className="inline text-amber-300/40 mb-3" />
            </motion.div>
            <p className="text-base font-light text-slate-300/70 leading-[2] tracking-wide">{data.vision.content}</p>
            <div className="mt-5 text-xs font-mono text-slate-600 tracking-[0.3em]">
              <AnimNum value={totalStars} /> ★
            </div>
          </motion.div>
        )}

        {/* Areas */}
        <div className="space-y-2">
          {data.areas.map((area: any, ai: number) => {
            const expanded = expandedAreas.has(area.id);
            const colorClass = AREA_COLOR[area.name] || "text-slate-400/70";
            const glow = AREA_GLOW[area.name] || "transparent";

            return (
              <motion.div key={area.id}
                initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: ai * 0.06, type: "spring", stiffness: 300, damping: 30 }}>

                <motion.button onClick={() => toggle(expandedAreas, area.id, setExpandedAreas)}
                  whileHover={{ x: 2 }}
                  className={cn("w-full flex items-center justify-between px-6 py-4 rounded-2xl transition-all duration-300",
                    "bg-white/[0.015] border border-white/[0.04] hover:border-white/[0.08]",
                    expanded && "bg-white/[0.03] border-white/[0.07]"
                  )}
                  style={expanded ? { boxShadow: `0 0 40px ${glow}` } : {}}>
                  <div className="flex items-center gap-3">
                    <motion.div animate={{ rotate: expanded ? 90 : 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}>
                      <ChevronRight size={13} className="text-slate-600" />
                    </motion.div>
                    <span className="text-sm tracking-wide text-slate-300">{area.name}</span>
                  </div>
                  <span className={cn("text-xs font-mono tracking-wider", colorClass)}>
                    <AnimNum value={area.completion_count} /> ★
                  </span>
                </motion.button>

                <AnimatePresence>
                  {expanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden">
                      <div className="ml-6 mt-1.5 space-y-0.5 border-l border-white/[0.04] pl-4">
                        {area.projects.map((proj: any, pi: number) => {
                          const frozen = proj.status === "frozen";
                          const pExp = expandedProjects.has(proj.id);

                          return (
                            <motion.div key={proj.id}
                              initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: pi * 0.04, type: "spring", stiffness: 300, damping: 28 }}>
                              <button onClick={() => !frozen && toggle(expandedProjects, proj.id, setExpandedProjects)}
                                className={cn("w-full flex items-center justify-between px-4 py-2.5 rounded-xl transition-all duration-200",
                                  frozen ? "opacity-50 cursor-default" : "hover:bg-white/[0.02] cursor-pointer",
                                  pExp && "bg-white/[0.02]")}>
                                <div className="flex items-center gap-2.5">
                                  {frozen ? <Snowflake size={11} className="text-slate-600" />
                                    : proj.status === "completed" ? <Check size={11} className="text-emerald-400/60" />
                                    : proj.status === "in_progress" ? <Zap size={11} className={colorClass} />
                                    : <motion.div animate={{ rotate: pExp ? 90 : 0 }}
                                        transition={{ type: "spring", stiffness: 400, damping: 25 }}>
                                        <ChevronRight size={11} className="text-slate-700" />
                                      </motion.div>}
                                  <span className={cn("text-sm", frozen ? "text-slate-700" : "text-slate-400")}>{proj.name}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                  {proj.total_one_time > 0 && !frozen && (
                                    <span className="text-[10px] text-slate-700 font-mono">{proj.done_one_time}/{proj.total_one_time}</span>
                                  )}
                                  <span className={cn("text-[10px] font-mono", frozen ? "text-slate-800" : "text-slate-600")}>
                                    {frozen ? "—" : <><AnimNum value={proj.completion_count} />★</>}
                                  </span>
                                </div>
                              </button>

                              <AnimatePresence>
                                {pExp && proj.tasks.length > 0 && (
                                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}
                                    className="overflow-hidden">
                                    <div className="ml-6 py-1 space-y-px border-l border-white/[0.03] pl-3">
                                      {proj.tasks.map((task: any, ti: number) => (
                                        <motion.div key={task.id}
                                          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                                          transition={{ delay: ti * 0.03 }}
                                          className="flex items-center justify-between px-3 py-1.5 rounded-lg">
                                          <div className="flex items-center gap-2.5">
                                            <motion.div
                                              animate={task.done ? { scale: [1, 1.3, 1] } : {}}
                                              transition={{ duration: 2, repeat: Infinity }}
                                              className={cn("w-1.5 h-1.5 rounded-full",
                                                task.done || task.status === "completed" ? "bg-amber-300/60 shadow-[0_0_6px_rgba(253,230,138,0.4)]"
                                                  : task.type === "recurring" ? "bg-cyan-400/30" : "bg-slate-700/50"
                                              )} />
                                            <span className={cn("text-xs",
                                              task.done || task.status === "completed" ? "text-slate-400/80" : "text-slate-600"
                                            )}>{task.name}</span>
                                          </div>
                                          <span className="text-[10px] font-mono text-slate-700">
                                            {task.type === "recurring" ? `×${task.completion_count}` : task.done ? "✓" : ""}
                                          </span>
                                        </motion.div>
                                      ))}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </motion.div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
