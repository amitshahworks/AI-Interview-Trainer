import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, Eye, Play, GitCompareArrows, CalendarDays } from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";
import Loader from "../components/Loader";

const interviewTypes = ["Technical", "HR", "Behavioral", "Mixed", "Coding"];
const isScoredInterview = (interview) =>
  interview.status === "completed" &&
  interview.interviewType !== "Coding" &&
  interview.overallScore !== null &&
  interview.overallScore !== undefined &&
  Number.isFinite(Number(interview.overallScore));

function History() {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filters, setFilters] = useState({ from: "", to: "", type: "" });
  const [draftFilters, setDraftFilters] = useState(filters);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    let active = true;
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, value]) => value)
    );
    api.get("/interview/history", { params })
      .then(({ data }) => {
        if (!active) return;
        setInterviews(data);
        setError(false);
        setSelectedIds((ids) => ids.filter((id) => data.some((item) => item._id === id)));
      })
      .catch((requestError) => {
        if (!active) return;
        setError(true);
        toast.error(requestError.response?.data?.message || "Could not load interview history");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters]);

  const applyFilters = (event) => {
    event.preventDefault();
    setLoading(true);
    setSelectedIds([]);
    setFilters({ ...draftFilters });
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm("Delete this interview? This can't be undone.");
    if (!confirmed) return;

    try {
      await api.delete(`/interview/${id}`);
      setInterviews((previous) => previous.filter((interview) => interview._id !== id));
      setSelectedIds((ids) => ids.filter((selectedId) => selectedId !== id));
      toast.success("Interview deleted");
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || "Could not delete interview");
    }
  };

  const toggleComparison = (id) => {
    setSelectedIds((ids) => ids.includes(id)
      ? ids.filter((selectedId) => selectedId !== id)
      : ids.length < 2 ? [...ids, id] : ids);
  };

  if (loading) return <Loader text="Loading history..." />;

  if (error) {
    return (
      <main className="page-shell max-w-4xl">
        <section className="surface-card mx-auto max-w-lg p-8 text-center">
          <h1 className="text-xl font-semibold">History unavailable</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Could not load your interview records.
          </p>
          <button type="button" onClick={() => { setLoading(true); setError(false); setFilters({ ...filters }); }} className="button-primary mt-5">
            Retry
          </button>
        </section>
      </main>
    );
  }

  const selectedInterviews = interviews.filter((interview) => selectedIds.includes(interview._id));

  return (
    <main className="page-shell max-w-6xl">
      <header className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">Your saved practice</p>
          <h1 className="text-3xl font-semibold tracking-tight">Interview history</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Review feedback, resume an interview, export a report, or compare two scored sessions.
          </p>
        </div>
        <Link to="/interview/setup" className="button-primary self-start sm:self-auto">Start an interview</Link>
      </header>

      <form onSubmit={applyFilters} className="surface-card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto] lg:items-end">
        <label className="field-label">
          From
          <input type="date" value={draftFilters.from} onChange={(event) => setDraftFilters({ ...draftFilters, from: event.target.value })} className="field-control mt-1" />
        </label>
        <label className="field-label">
          To
          <input type="date" value={draftFilters.to} onChange={(event) => setDraftFilters({ ...draftFilters, to: event.target.value })} className="field-control mt-1" />
        </label>
        <label className="field-label">
          Interview type
          <select value={draftFilters.type} onChange={(event) => setDraftFilters({ ...draftFilters, type: event.target.value })} className="field-control mt-1">
            <option value="">All types</option>
            {interviewTypes.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <button type="submit" className="button-secondary">
          <CalendarDays size={16} aria-hidden="true" /> Apply filters
        </button>
      </form>

      {selectedIds.length > 0 && (
        <section className="surface-card mb-5 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <GitCompareArrows size={17} className="text-indigo-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Interview comparison</h2>
            </div>
            <button type="button" className="text-xs font-medium text-slate-500 hover:text-indigo-600" onClick={() => setSelectedIds([])}>
              Clear selection
            </button>
          </div>
          {selectedInterviews.length === 2 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                    <th scope="col" className="px-4 py-3">Measure</th>
                    {selectedInterviews.map((item) => (
                      <th scope="col" className="px-4 py-3" key={item._id}>
                        {item.role} · {item.interviewType} · {new Date(item.createdAt).toLocaleDateString()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {[
                    ["Date", (item) => new Date(item.createdAt).toLocaleDateString()],
                    ["Interview type", (item) => `${item.interviewType} · ${item.difficulty || "Medium"}`],
                    ["Score", (item) => `${Number(item.overallScore).toFixed(1)}/10`],
                    ["Evaluation", (item) => item.evaluationMode === "ai" ? `AI · ${item.aiProvider || "provider"}` : item.evaluationMode === "mixed" ? "Mixed AI and heuristic" : "Simulated / heuristic"],
                    ["Strongest skills", (item) => item.strongestSkills?.join(", ") || "Not recorded"],
                    ["Priorities", (item) => item.learningPriorities?.join(", ") || "Not recorded"],
                  ].map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row" className="px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</th>
                      {selectedInterviews.map((item) => (
                        <td key={item._id} className="max-w-sm px-4 py-3 text-sm text-slate-700 dark:text-slate-200">{value(item)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-4 pb-4 text-xs text-slate-500 dark:text-slate-400">
                Scores are persisted interview evaluations; simulated and AI-generated sources are labeled separately. Coding practice is not eligible for comparison.
              </p>
            </div>
          ) : (
            <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">Select one more scored interview to compare two sessions.</p>
          )}
        </section>
      )}

      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{interviews.length} interview{interviews.length === 1 ? "" : "s"}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Select up to two scored sessions to compare</p>
      </div>

      {interviews.length === 0 ? (
        <section className="surface-card p-8 text-center">
          <h2 className="text-lg font-semibold">No interviews in this range</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Try different filters, or start a practice session.</p>
          <Link to="/interview/setup" className="button-primary mt-5">Start an interview</Link>
        </section>
      ) : (
        <div className="space-y-3">
          {interviews.map((interview) => {
            const scored = isScoredInterview(interview);
            const selected = selectedIds.includes(interview._id);
            return (
              <article key={interview._id} className="surface-card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                <div className="flex min-w-0 items-start gap-3">
                  {scored && (
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={!selected && selectedIds.length >= 2}
                      onChange={() => toggleComparison(interview._id)}
                      aria-label={`Select ${interview.role} ${interview.interviewType} interview from ${new Date(interview.createdAt).toLocaleDateString()} for comparison`}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  )}
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold">{interview.role}</h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {interview.interviewType} · {interview.experienceLevel} · {interview.difficulty || "Medium"} · {interview.totalQuestions || 5} questions · {new Date(interview.createdAt).toLocaleDateString()}
                    </p>
                    <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {interview.interactionMode === "coding"
                        ? "JavaScript practice · "
                        : interview.interactionMode === "voice"
                          ? "Voice interview · "
                          : ""}
                      {interview.personalizationMode && interview.personalizationMode !== "standard"
                        ? `${interview.personalizationMode.replace("-", " ")} · `
                        : ""}
                      {interview.evaluationMode === "ai"
                        ? `AI evaluation · ${interview.aiProvider || "provider"}`
                        : interview.evaluationMode === "mixed"
                          ? "Mixed AI and heuristic evaluation"
                        : "Simulated / heuristic evaluation"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    interview.status === "completed"
                      ? interview.interviewType === "Coding"
                        ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                        : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : "bg-yellow-50 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-300"
                  }`}>
                    {interview.status === "completed"
                      ? interview.interviewType === "Coding"
                        ? "Practice complete · unscored"
                        : `${Number(interview.overallScore).toFixed(1)}/10`
                      : "In progress"}
                  </span>
                  {interview.status !== "completed" && (
                    <Link to={`/interview/session/${interview._id}`} className="icon-action text-indigo-600 dark:text-indigo-300" title="Resume interview" aria-label={`Resume ${interview.role} interview`}>
                      <Play size={17} aria-hidden="true" />
                    </Link>
                  )}
                  <Link to={`/interview/${interview._id}`} className="icon-action" title="View details" aria-label={`View details for ${interview.role} interview`}>
                    <Eye size={17} aria-hidden="true" />
                  </Link>
                  <button type="button" onClick={() => handleDelete(interview._id)} className="icon-action hover:text-red-600" title="Delete interview" aria-label={`Delete ${interview.role} interview`}>
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default History;
