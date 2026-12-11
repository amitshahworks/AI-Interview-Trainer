import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  Circle,
  Code2,
  RefreshCw,
  Sparkles,
  Target,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";
import Loader from "../components/Loader";

const formatDate = (value) => value ? new Date(value).toLocaleDateString() : "Not started";

function CareerCoach() {
  const [plan, setPlan] = useState(null);
  const [targetRole, setTargetRole] = useState("");
  const [enhancedAvailable, setEnhancedAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/career-coach")
      .then(({ data }) => {
        if (!active) return;
        setPlan(data.plan);
        setTargetRole(data.plan.targetRole || "");
        setEnhancedAvailable(Boolean(data.enhancedAvailable));
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || "Could not load your coaching plan.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updatePlan = async (endpoint, body) => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(`/career-coach/${endpoint}`, body);
      setPlan(data.plan);
      setTargetRole(data.plan.targetRole || "");
      setEnhancedAvailable(Boolean(data.enhancedAvailable));
      toast.success(endpoint === "enhance" && data.plan.evaluationMode === "ai"
        ? "Enhanced coaching plan generated"
        : "Practice plan updated");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not update your plan.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const handleEnhancedPlan = () => {
    const confirmed = window.confirm(
      "This sends a limited summary of your saved interview feedback and target role to the configured AI provider. Provider usage may incur charges. Continue only if this is covered by your free tier."
    );
    if (confirmed) updatePlan("enhance", { targetRole });
  };

  const toggleTask = async (task) => {
    try {
      const { data } = await api.put(`/career-coach/tasks/${task._id}`, {
        completed: !task.completedAt,
      });
      setPlan((current) => ({
        ...current,
        tasks: current.tasks.map((item) => item._id === data.task._id ? data.task : item),
      }));
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not update task progress");
    }
  };

  if (loading) return <Loader text="Building your coaching plan..." />;

  if (error && !plan) {
    return (
      <main className="page-shell max-w-3xl">
        <section className="surface-card p-8 text-center">
          <h1 className="text-xl font-semibold">Career Coach unavailable</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{error}</p>
        </section>
      </main>
    );
  }

  const completedTasks = plan?.tasks.filter((task) => task.completedAt).length || 0;
  const totalTasks = plan?.tasks.length || 0;
  const progress = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <main className="page-shell max-w-6xl">
      <header className="mb-7 grid gap-5 lg:grid-cols-[1.4fr_0.8fr] lg:items-end">
        <div>
          <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">
            <Sparkles size={14} aria-hidden="true" /> Personalized development
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">Career Coach</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
            A practical learning plan built from your saved interview feedback. Recommendations are coaching guidance, not hiring predictions.
          </p>
        </div>
        <form
          className="surface-card flex flex-col gap-2 p-4 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            updatePlan("refresh", { targetRole });
          }}
        >
          <label className="field-label flex-1">
            Target role
            <input
              value={targetRole}
              onChange={(event) => setTargetRole(event.target.value)}
              maxLength={80}
              placeholder="e.g. Frontend Engineer"
              className="field-control mt-1"
            />
          </label>
          <button type="submit" className="button-secondary shrink-0" disabled={busy}>
            <RefreshCw size={15} aria-hidden="true" className={busy ? "animate-spin" : ""} />
            Update plan
          </button>
        </form>
      </header>

      {error && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200" role="alert">
          {error}
        </p>
      )}

      <section className="mb-5 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="surface-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold ${
                plan?.evaluationMode === "ai"
                  ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
              }`}>
                {plan?.evaluationMode === "ai" ? "AI-enhanced recommendations" : "Local deterministic plan"}
              </span>
              <h2 className="mt-3 text-xl font-semibold">{plan?.targetRole || "Your target role"}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {plan?.personalizationStatus === "evidence-based"
                  ? `Based on ${plan.evidence?.scoredInterviewCount || 0} completed scored interview${plan.evidence?.scoredInterviewCount === 1 ? "" : "s"}.`
                  : "Starter recommendations only. Complete a scored interview to see evidence-based skill gaps."}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 text-center dark:bg-slate-900">
              <p className="text-2xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">{progress}%</p>
              <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">7-day plan complete</p>
            </div>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-label="Seven-day plan completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {completedTasks} of {totalTasks} learning tasks completed · plan updated {formatDate(plan?.updatedAt)}
          </p>
        </div>

        <div className="surface-card p-5 sm:p-6">
          <h2 className="section-title">Skill-gap analysis</h2>
          <p className="section-caption mb-4">Observed competency averages can include AI and heuristic evaluations. Coding practice is excluded.</p>
          {plan?.skillGaps?.length ? (
            <ul className="space-y-3">
              {plan.skillGaps.map((gap) => (
                <li key={gap.key} className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{gap.skill}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{gap.evidenceCount} evaluated response{gap.evidenceCount === 1 ? "" : "s"}</p>
                  </div>
                  <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">{gap.score}/10</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              No competency score is below the coaching threshold yet, or there is not enough scored interview data.
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <section className="surface-card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="section-title">Seven-day practice plan</h2>
              <p className="section-caption">Check off completed activities. Progress is saved to your account.</p>
            </div>
            <CalendarDays size={18} className="text-indigo-500" aria-hidden="true" />
          </div>
          <ul className="space-y-2">
            {plan?.sevenDayPlan?.map((day) => {
              const task = plan.tasks.find((item) => item.day === day.day);
              const isComplete = Boolean(task?.completedAt);
              return (
                <li key={day.day} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => task && toggleTask(task)}
                      disabled={!task}
                      aria-label={`${isComplete ? "Mark incomplete" : "Mark complete"}: day ${day.day}`}
                      className="mt-0.5 rounded-full text-indigo-600 focus-ring dark:text-indigo-300"
                    >
                      {isComplete ? <CheckCircle2 size={20} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className={`text-sm font-semibold ${isComplete ? "text-slate-400 line-through" : ""}`}>
                          Day {day.day} · {day.focus}
                        </p>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{day.durationMinutes} min</span>
                      </div>
                      <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">{day.activity}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-5">
          <section className="surface-card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <BookOpenCheck className="text-indigo-500" size={18} aria-hidden="true" />
              <h2 className="section-title">Thirty-day roadmap</h2>
            </div>
            <ol className="space-y-4">
              {plan?.thirtyDayRoadmap?.map((week) => (
                <li key={week.week} className="relative border-l border-indigo-200 pl-4 dark:border-indigo-900">
                  <span className="absolute -left-1 top-1 h-2 w-2 rounded-full bg-indigo-500" />
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">Week {week.week}</p>
                  <p className="mt-1 text-sm font-medium">{week.focus}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{week.outcome}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="surface-card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <Code2 className="text-indigo-500" size={18} aria-hidden="true" />
              <h2 className="section-title">Suggested coding exercises</h2>
            </div>
            <ul className="space-y-3">
              {plan?.codingExercises?.map((exercise) => (
                <li key={exercise.id} className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{exercise.title}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{exercise.topic} · {exercise.difficulty}</p>
                  </div>
                  <Link to="/interview/setup" aria-label={`Start a coding interview to practice ${exercise.title}`} className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50 focus-ring dark:text-indigo-300 dark:hover:bg-indigo-950/50">
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] leading-5 text-amber-700 dark:text-amber-300">
              Browser-visible coding tests are practice feedback only and are not authoritative assessment scores.
            </p>
          </section>
        </div>
      </div>

      <section className="mt-5 grid gap-5 lg:grid-cols-3">
        {[
          ["Technical topics", plan?.technicalTopics],
          ["Behavioral topics", plan?.behavioralTopics],
          ["Next interview recommendations", plan?.nextInterviewRecommendations],
        ].map(([title, items]) => (
          <article key={title} className="surface-card p-5">
            <h2 className="mb-3 text-sm font-semibold">{title}</h2>
            <ul className="space-y-2">
              {(items || []).map((item) => (
                <li key={item} className="flex gap-2 text-sm leading-5 text-slate-600 dark:text-slate-300">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  {item}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      {enhancedAvailable && (
        <section className="surface-card mt-5 flex flex-col justify-between gap-4 border-indigo-100 bg-indigo-50/50 p-5 dark:border-indigo-900/60 dark:bg-indigo-950/20 sm:flex-row sm:items-center">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles size={16} aria-hidden="true" /> Optional AI-enhanced plan</p>
            <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
              Sends a bounded summary of interview feedback and your target role to the configured provider. No resume file or raw answers are sent.
            </p>
          </div>
          <button type="button" className="button-secondary shrink-0" onClick={handleEnhancedPlan} disabled={busy}>
            <Sparkles size={15} aria-hidden="true" /> Generate with AI
          </button>
        </section>
      )}

      <p className="mt-5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Target size={14} aria-hidden="true" />
        Recommendations are practice guidance based on saved interviews; they do not estimate hiring outcomes.
      </p>
    </main>
  );
}

export default CareerCoach;
