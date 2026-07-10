// frontend/src/components/DietPlanner.jsx
import React, { useState, useEffect } from "react";
import { postDietPlan } from "../utils/api";

const ROULETTE_ITEMS = [
  {
    title: "Pregnancy Thali",
    category: "Balanced Lunch / Dinner",
    image: "/indian_pregnancy_meal.png",
    description: "Spinach dal, paneer bhurji, fresh salad, whole wheat roti, and probiotic curd. Rich in protein, folate, and calcium.",
  },
  {
    title: "Steaming Idlis & Ragi Upma",
    category: "Nutrient-Dense Breakfast",
    image: "/indian_pregnancy_breakfast.png",
    description: "Fiber-rich and iron-dense breakfast served with tomato sambar and mint coconut chutney for digestive comfort.",
  },
  {
    title: "Roasted Makhana & Chia Pudding",
    category: "Healthy Snacking",
    image: "/indian_pregnancy_snacks.png",
    description: "Calcium-packed roasted lotus seeds paired with omega-3 rich chia fruit pudding and mixed walnuts/almonds.",
  },
];

export default function DietPlanner({ user }) {
  const storageKey = `heralink_diet_plans_${user?.user_id}`;
  
  // Hydrate local cache on mount
  const [plans, setPlans] = useState(() => {
    try {
      const cached = localStorage.getItem(storageKey);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [activePlanIdx, setActivePlanIdx] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);

  // Meal Roulette State
  const [rouletteIdx, setRouletteIdx] = useState(0);
  const [spinning, setSpinning] = useState(false);

  // Sync state to localStorage
  useEffect(() => {
    if (plans.length > 0) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(plans));
      } catch (e) {
        console.error("Failed to save diet plans to localStorage:", e);
      }
    }
  }, [plans, storageKey]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const result = await postDietPlan(user?.user_id);
      
      // The API returns a dictionary:
      // { user_id, plan, timestamp, history }
      // Where history contains the updated 3-week list of plans.
      if (result && Array.isArray(result.history)) {
        // Sort history by timestamp descending so the newest is index 0
        const sortedHistory = [...result.history].sort(
          (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
        );
        setPlans(sortedHistory);
        setActivePlanIdx(0);
      }
    } catch (err) {
      setError(
        err.message.includes("Could not reach backend")
          ? "Backend server offline. Start FastAPI to generate a new AI diet plan."
          : `Generation failed: ${err.message}`
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const spinRoulette = () => {
    if (spinning) return;
    setSpinning(true);
    let count = 0;
    const interval = setInterval(() => {
      setRouletteIdx((prev) => (prev + 1) % ROULETTE_ITEMS.length);
      count++;
      if (count > 8) {
        clearInterval(interval);
        // Settle on a random index
        const finalIdx = Math.floor(Math.random() * ROULETTE_ITEMS.length);
        setRouletteIdx(finalIdx);
        setSpinning(false);
      }
    }, 150);
  };

  const currentPlan = plans[activePlanIdx] || null;

  return (
    <div className="max-w-4xl space-y-6">
      {/* ── Header ── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-slate-100 font-semibold text-lg mb-1 flex items-center gap-2">
            <span>🥗</span> Maternal Diet Planner
          </h2>
          <p className="text-slate-500 text-xs uppercase tracking-widest font-mono">
            Personalized Pregnancy Nutrition Platform
          </p>
        </div>
        <button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-slate-100 text-sm font-semibold rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-40"
        >
          {isGenerating ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full border-2 border-slate-100 border-t-transparent animate-spin" />
              Synthesizing Plan...
            </span>
          ) : (
            "Generate Personalized Diet Plan"
          )}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-950/40 border border-rose-800 text-rose-300 text-xs rounded-xl flex items-center gap-2">
          <span>🚨</span>
          <p className="font-semibold">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* ── Left Sidebar: History & Food Roulette ── */}
        <div className="md:col-span-1 space-y-6">
          {/* Card 1: History (Last 3 Weeks) */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl space-y-4">
            <h3 className="text-slate-400 text-xs font-bold uppercase tracking-wider font-mono">
              🕒 Diet Plan History
            </h3>
            {plans.length === 0 ? (
              <p className="text-slate-650 text-xs italic">No historical plans generated.</p>
            ) : (
              <div className="space-y-2">
                {plans.map((p, idx) => {
                  const dateStr = new Date(p.timestamp).toLocaleDateString([], {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                  });
                  const isActive = activePlanIdx === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => setActivePlanIdx(idx)}
                      className={`w-full text-left p-3 rounded-lg border text-xs transition-all ${
                        isActive
                          ? "bg-cyan-950/40 border-cyan-800 text-cyan-300"
                          : "bg-slate-950/40 border-slate-850 text-slate-400 hover:bg-slate-850/50 hover:text-slate-200"
                      }`}
                    >
                      <p className="font-semibold">Week {plans.length - idx} Plan</p>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">{dateStr}</p>
                    </button>
                  );
                })}
              </div>
            )}
            <p className="text-[10px] text-slate-600 font-sans mt-4 italic leading-relaxed">
              * We maintain up to 3 weeks of historical plan records locally for offline reference.
            </p>
          </div>

          {/* Card 2: Food Image Roulette */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl space-y-4 flex flex-col justify-between">
            <div>
              <h3 className="text-slate-400 text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-1.5">
                <span>🎡</span> Meal Roulette
              </h3>
              <p className="text-[10px] text-slate-500 mt-1 leading-normal">
                Need meal inspiration? Spin the roulette to select a pregnancy-safe recipe suggestion.
              </p>
            </div>
            
            <div className="relative aspect-video w-full rounded-lg overflow-hidden border border-slate-850 bg-slate-950 flex items-center justify-center">
              {spinning && (
                <div className="absolute inset-0 bg-cyan-950/20 backdrop-blur-xs flex items-center justify-center z-10">
                  <span className="text-2xl animate-spin">🌀</span>
                </div>
              )}
              <img
                src={ROULETTE_ITEMS[rouletteIdx].image}
                alt={ROULETTE_ITEMS[rouletteIdx].title}
                className={`object-cover w-full h-full transition-transform duration-350 ${
                  spinning ? "scale-110 blur-[1px]" : "scale-100"
                }`}
              />
              <span className="absolute bottom-2 left-2 bg-slate-900/90 text-cyan-400 border border-slate-800 px-2 py-0.5 rounded text-[10px] font-bold font-mono">
                {ROULETTE_ITEMS[rouletteIdx].category}
              </span>
            </div>

            <div className="space-y-1">
              <h4 className="text-slate-200 text-xs font-bold font-mono">
                {ROULETTE_ITEMS[rouletteIdx].title}
              </h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {ROULETTE_ITEMS[rouletteIdx].description}
              </p>
            </div>

            <button
              onClick={spinRoulette}
              disabled={spinning}
              className="w-full py-2 bg-cyan-900/40 hover:bg-cyan-900/70 border border-cyan-800 text-cyan-300 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <span>🎰</span> {spinning ? "Selecting..." : "Spin Meal Roulette"}
            </button>
          </div>
        </div>

        {/* ── Right Panel: Plan Display ── */}
        <div className="md:col-span-3 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-6 min-h-[400px] flex flex-col justify-between">
          {!currentPlan ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 p-8">
              <span className="text-4xl">🗒️</span>
              <h4 className="text-slate-350 text-sm font-semibold">No Diet Plan Loaded</h4>
              <p className="text-slate-500 text-xs max-w-sm">
                Click "Generate Personalized Diet Plan" to query the LLaMA 3 engine. It will automatically compile your demographics, smartwatch telemetry logs, drug checks, and gynaecological screening histories to compose a pregnancy-safe diet.
              </p>
            </div>
          ) : (
            <div className="flex-1 space-y-6">
              {/* Vitals Summary Banner inside Plan */}
              <div className="border-b border-slate-800 pb-4 flex justify-between items-center flex-wrap gap-2">
                <div>
                  <h3 className="text-slate-200 font-semibold text-sm">
                    Pregnancy Diet Program
                  </h3>
                  <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                    ID: {user?.user_id} · Generated: {new Date(currentPlan.timestamp).toLocaleString()}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded bg-cyan-950 border border-cyan-800 text-cyan-400 text-[10px] font-bold font-mono">
                  ACTIVE PLAN
                </span>
              </div>

              {/* Plan content parsed with custom meal blocks */}
              <div className="text-slate-300 text-sm font-sans space-y-4 leading-relaxed max-h-[500px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                {currentPlan.plan.split("\n").map((line, idx) => {
                  const trimmed = line.trim();
                  if (!trimmed) return <div key={idx} className="h-2" />;

                  // Style Day or Main Headings
                  if (trimmed.toLowerCase().startsWith("day") || trimmed.startsWith("###") || trimmed.startsWith("##")) {
                    return (
                      <h4 key={idx} className="text-cyan-300 font-bold font-mono text-sm border-b border-slate-850 pb-1 mt-6">
                        {trimmed.replace(/^###\s*|^##\s*/, "")}
                      </h4>
                    );
                  }

                  // Style Meals labels (Breakfast, Lunch, etc.)
                  if (trimmed.startsWith("*") || trimmed.startsWith("-")) {
                    return (
                      <p key={idx} className="pl-4 text-xs flex items-start gap-1">
                        <span className="text-cyan-500 font-bold mt-0.5">•</span>
                        <span>{trimmed.replace(/^[\*\-]\s*/, "")}</span>
                      </p>
                    );
                  }

                  return <p key={idx} className="text-slate-300 text-xs">{trimmed}</p>;
                })}
              </div>

              {/* Required Medical Disclaimer */}
              <div className="mt-8 pt-4 border-t border-slate-800 bg-slate-950/40 p-4 rounded-xl border border-slate-850">
                <div className="flex gap-2 text-slate-400 text-xs">
                  <span className="text-base shrink-0">⚕️</span>
                  <p className="italic leading-normal">
                    This is general nutrition guidance, not a personalized medical or dietetic prescription. Please confirm any dietary changes with your OB-GYN or a registered dietitian.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
