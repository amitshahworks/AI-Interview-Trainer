import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Flame,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import StatCard from "../components/StatCard";
import SimpleLineChart from "../components/SimpleLineChart";
import Loader from "../components/Loader";

const interviewTypes = ["Technical", "HR", "Behavioral", "Mixed", "Coding"];

const scoreLabel = (score) =>
  score !== null && score !== undefined && score !== "" && Number.isFinite(Number(score))
    ? `${Number(score).toFixed(1)}/10`
    : "—";

function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ from: "", to: "", type: "" });
  const [draftFilters, setDraftFilters] = useState(filters);

  useEffect(() => {
    let active = true;
    const fetchStats = async () => {
      try {
        const params = Object.fromEntries(
          Object.entries(filters).filter(([, value]) => value)
        );
        const res = await api.get("/dashboard", { params });
        if (active) {
          setStats(res.data);
          setError("");
        }
      } catch (requestError) {
        console.error("Failed to load dashboard stats", requestError);
        if (active) {
          setError(requestError.response?.data?.message || "Could not load your interview analytics.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchStats();
    return () => {
      active = false;
    };
  }, [filters]);

  const applyFilters = (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setFilters({ ...draftFilters });
  };

  if (loading && !stats) return <Loader text="Loading your dashboard..." />;

  if (error || !stats) {
    return (
      <main className="page-shell max-w-6xl">
        <section className="surface-card mx-auto max-w-lg p-8 text-center">
          <h1 className="text-xl font-semibold">Dashboard unavailable</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setFilters({ ...filters });
            }}
            className="button-primary mt-5"
          >
            Retry
          </button>
        </section>
      </main>
    );
  }

  const activeDays = stats.practiceConsistency?.activeDaysLast7 || 0;
  const currentStreak = stats.practiceConsistency?.currentStreak || 0;

  return (
    <main className="page-shell max-w-6xl">
      <header className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">
            <Sparkles size={14} aria-hidden="true" /> Your practice workspace
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user?.name?.split(" ")[0] || "there"}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-500 dark:text-slate-400">
            A clear view of your completed practice, measured progress, and what to work on next.
          </p>
        </div>
        <Link to="/interview/setup" className="button-primary self-start md:self-auto">
          Start an interview
        </Link>
      </header>

      <form onSubmit={applyFilters} className="surface-card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto] lg:items-end">
        <label className="field-label">
          From
          <input
            type="date"
            value={draftFilters.from}
            onChange={(event) => setDraftFilters({ ...draftFilters, from: event.target.value })}
            className="field-control mt-1"
          />
        </label>
        <label className="field-label">
          To
          <input
            type="date"
            value={draftFilters.to}
            onChange={(event) => setDraftFilters({ ...draftFilters, to: event.target.value })}
            className="field-control mt-1"
          />
        </label>
        <label className="field-label">
          Interview type
          <select
            value={draftFilters.type}
            onChange={(event) => setDraftFilters({ ...draftFilters, type: event.target.value })}
            className="field-control mt-1"
          >
            <option value="">All types</option>
            {interviewTypes.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <button type="submit" className="button-secondary">
          <CalendarDays size={16} aria-hidden="true" /> Apply filters
        </button>
      </form>

      {loading && (
        <p className="mb-3 text-xs text-slate-500" role="status">Updating analytics…</p>
      )}

      <section aria-label="Interview summary statistics" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total interviews" value={stats.totalInterviews} icon={<Target size={19} />} />
        <StatCard label="Completed interviews" value={stats.completedInterviews} icon={<CheckCircle2 size={19} />} />
        <StatCard
          label="Average scored interview"
          value={stats.scoredInterviewCount ? `${scoreLabel(stats.averageScore)}` : "—"}
          icon={<TrendingUp size={19} />}
          detail={`${stats.scoredInterviewCount} scored · coding practice excluded`}
        />
        <StatCard
          label="Practice consistency"
          value={`${currentStreak} day${currentStreak === 1 ? "" : "s"}`}
          icon={<Flame size={19} />}
          detail={`${activeDays} active day${activeDays === 1 ? "" : "s"} in the last 7`}
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section className="surface-card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="section-title">Performance over time</h2>
              <p className="section-caption">
                Completed scored interviews only; browser coding practice is not an authoritative score.
              </p>
            </div>
            {stats.scoreChange !== null && (
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                stats.scoreChange >= 0
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
              }`}>
                {stats.scoreChange > 0 ? "+" : ""}{stats.scoreChange} since previous
              </span>
            )}
          </div>
          <SimpleLineChart data={stats.improvementGraph} />
          <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{stats.improvementGraph.length} recent scored sessions shown</span>
            <span>Best: {scoreLabel(stats.bestScore)}</span>
          </div>
        </section>

        <section className="surface-card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="section-title">Competency breakdown</h2>
              <p className="section-caption">Averages from persisted interview evaluations.</p>
            </div>
            <Award className="text-indigo-500" size={20} aria-hidden="true" />
          </div>
          {stats.competencies.length ? (
            <div className="space-y-4">
              {stats.competencies.map((item) => (
                <div key={item.key}>
                  <div className="mb-1.5 flex justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">{item.label}</span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">{scoreLabel(item.score)}</span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                    role="progressbar"
                    aria-label={`${item.label} average`}
                    aria-valuemin={0}
                    aria-valuemax={10}
                    aria-valuenow={item.score}
                  >
                    <div className="h-full rounded-full bg-indigo-500" style={{ width: `${item.score * 10}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              Competency scores will appear after a scored interview.
            </p>
          )}
          {(stats.strongestSkills.length > 0 || stats.weakestSkills.length > 0) && (
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">Strongest</p>
                <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">{stats.strongestSkills.slice(0, 2).map((item) => item.label).join(" · ") || "—"}</p>
              </div>
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">Practice next</p>
                <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">{stats.weakestSkills.slice(0, 2).map((item) => item.label).join(" · ") || "—"}</p>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="surface-card p-5 sm:p-6">
          <h2 className="section-title">Performance by interview type</h2>
          <p className="section-caption mb-4">Coding practice is intentionally excluded from scored comparisons.</p>
          {stats.byType.length ? (
            <div className="space-y-2">
              {stats.byType.map((item) => (
                <div key={item.type} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-900">
                  <div>
                    <p className="text-sm font-medium">{item.type}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.count} scored · {item.aiEvaluated} AI · {item.mixedEvaluated} mixed</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">{scoreLabel(item.averageScore)}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500 dark:text-slate-400">No scored interview types in this range.</p>}
        </section>

        <section className="surface-card p-5 sm:p-6">
          <h2 className="section-title">Performance by difficulty</h2>
          <p className="section-caption mb-4">Average score and source mix for completed interviews.</p>
          {stats.byDifficulty.length ? (
            <div className="space-y-2">
              {stats.byDifficulty.map((item) => (
                <div key={item.difficulty} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-900">
                  <div>
                    <p className="text-sm font-medium">{item.difficulty}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.count} scored · {item.aiEvaluated} AI · {item.mixedEvaluated} mixed</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">{scoreLabel(item.averageScore)}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500 dark:text-slate-400">No scored difficulty levels in this range.</p>}
          {stats.evaluationModes.length > 0 && (
            <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Evaluation sources: {stats.evaluationModes.map(({ mode, count }) =>
                `${mode === "ai" ? "Genuine AI" : mode === "mixed" ? "Mixed" : "Simulated / heuristic"} ${count}`
              ).join(" · ")}
            </p>
          )}
        </section>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        <section className="surface-card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="section-title">Recent activity</h2>
              <p className="section-caption">Latest sessions in the selected date and type range.</p>
            </div>
            <Clock3 size={18} className="text-slate-400" aria-hidden="true" />
          </div>
          {stats.recentActivity.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.recentActivity.map((interview) => (
                <li key={interview._id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{interview.role}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {interview.interactionMode === "coding" ? "Coding practice" : interview.interactionMode === "voice" ? "Voice" : "Text"} · {interview.interviewType} · {new Date(interview.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    interview.evaluationMode === "ai"
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  }`}>
                    {interview.status !== "completed"
                      ? "In progress"
                      : interview.interviewType === "Coding"
                        ? "Practice"
                        : interview.evaluationMode === "ai"
                          ? `AI · ${scoreLabel(interview.overallScore)}`
                            : interview.evaluationMode === "mixed"
                              ? `Mixed · ${scoreLabel(interview.overallScore)}`
                              : `Simulated · ${scoreLabel(interview.overallScore)}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-sm text-slate-500 dark:text-slate-400">No sessions match these filters yet.</p>
          )}
          <Link to="/history" className="mt-4 inline-flex text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">
            View history and compare <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section className="surface-card flex flex-col justify-between gap-5 p-5 sm:p-6">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
              <Target size={14} aria-hidden="true" /> Next best step
            </p>
            <h2 className="text-xl font-semibold tracking-tight">Turn feedback into a focused practice plan.</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Use your persisted interview feedback to prioritize skills, track weekly practice, and prepare for the next round.
            </p>
            {stats.improvementPriorities.length > 0 && (
              <ul className="mt-4 space-y-2">
                {stats.improvementPriorities.slice(0, 3).map((item) => (
                  <li key={item.topic} className="flex gap-2 text-sm text-slate-600 dark:text-slate-300">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                    <span>{item.topic}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link to="/career-coach" className="button-secondary w-full justify-center">
            <Sparkles size={16} aria-hidden="true" /> Open Career Coach
          </Link>
        </section>
      </div>
    </main>
  );
}

export default Dashboard;
