import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const roles = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Java Developer",
  "Python Developer",
  "Full Stack Developer",
  "Data Analyst",
  "HR Interview",
];
const experienceLevels = ["Fresher", "Mid", "Senior"];
const interviewTypes = ["Technical", "HR", "Behavioral", "Managerial", "Mixed", "Coding"];
const difficulties = ["Easy", "Medium", "Hard"];
const questionCounts = [5, 10, 15, 20];
const contextFields = [
  ["skills", "Technical skills"],
  ["programmingLanguages", "Programming languages"],
  ["projects", "Projects"],
  ["education", "Education"],
  ["experience", "Experience"],
  ["certifications", "Certifications"],
  ["achievements", "Relevant achievements"],
];
const toList = (value) =>
  value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

function InterviewSetup() {
  const [role, setRole] = useState(roles[0]);
  const [experienceLevel, setExperienceLevel] = useState(experienceLevels[0]);
  const [interviewType, setInterviewType] = useState(interviewTypes[0]);
  const [difficulty, setDifficulty] = useState("Medium");
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [interactionMode, setInteractionMode] = useState("text");
  const [autoSpeakQuestions, setAutoSpeakQuestions] = useState(false);
  const [focusText, setFocusText] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [personalizationMode, setPersonalizationMode] = useState("standard");
  const [context, setContext] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const isDemoUser = Boolean(user?.isDemo);
  const navigate = useNavigate();

  const updateContextField = (section, field, value) => {
    setContext((previous) => ({
      ...previous,
      [section]: {
        ...previous[section],
        [field]: toList(value),
      },
    }));
  };

  const previewContext = async () => {
    const includeResume = ["resume", "combined"].includes(personalizationMode);
    const includeJobDescription = ["job-description", "combined"].includes(personalizationMode);
    if (
      (includeResume && !resumeFile && !resumeText.trim()) ||
      (includeJobDescription && !jobDescription.trim())
    ) {
      toast.error("Provide the context required for the selected personalization mode.");
      return;
    }

    setExtracting(true);
    try {
      let response;
      if (includeResume && resumeFile) {
        const formData = new FormData();
        formData.append("resume", resumeFile);
        if (includeJobDescription) formData.append("jobDescription", jobDescription);
        response = await api.post("/interview/context/resume", formData);
      } else {
        response = await api.post("/interview/context/parse", {
          resumeText: includeResume ? resumeText : "",
          jobDescription: includeJobDescription ? jobDescription : "",
        });
      }
      setContext({
        resumeContext: response.data.resumeContext,
        jobDescriptionContext: response.data.jobDescriptionContext,
        personalizationMode: response.data.personalizationMode,
      });
      setPersonalizationMode(response.data.personalizationMode);
      if (roles.includes(response.data.jobDescriptionContext?.targetRole)) {
        setRole(response.data.jobDescriptionContext.targetRole);
      }
      toast.success("Context extracted. Review and edit before starting.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not extract interview context.");
    } finally {
      setExtracting(false);
    }
  };

  const handleStart = async () => {
    if (personalizationMode !== "standard" && !context) {
      toast.error("Extract and review the selected personalization context before starting.");
      return;
    }
    setLoading(true);
    try {
      const request = {
        role,
        experienceLevel,
        interviewType,
        interactionMode: interviewType === "Coding" ? "coding" : interactionMode,
        autoSpeakQuestions: interviewType !== "Coding" && autoSpeakQuestions,
        difficulty,
        totalQuestions,
        focusTopics: toList(focusText),
      };
      if (context?.resumeContext) {
        request.resumeContext = Object.fromEntries(
          contextFields.map(([field]) => [
            field,
            context.resumeContext[field] || [],
          ])
        );
        request.resumeContext.experienceYears = context.resumeContext.experienceYears || 0;
      }
      if (context?.jobDescriptionContext) {
        request.jobDescriptionContext = context.jobDescriptionContext;
      }
      const res = await api.post("/interview/start", request);
      navigate(`/interview/session/${res.data.interviewId}`);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not start the interview. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleStart();
        }}
        className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 sm:p-8"
      >
        <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-1">
          Set up your mock interview
        </h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">
          Choose your interview configuration and optionally personalize it with local resume or job description extraction.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-gray-600 dark:text-gray-300">
            Role
            <select
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
            >
              {roles.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>

          <label className="text-sm text-gray-600 dark:text-gray-300">
            Experience level
            <select
              value={experienceLevel}
              onChange={(event) => setExperienceLevel(event.target.value)}
              className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
            >
              {experienceLevels.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>

          <label className="text-sm text-gray-600 dark:text-gray-300">
            Interview type
            <select
              value={interviewType}
              onChange={(event) => {
                const nextType = event.target.value;
                setInterviewType(nextType);
                setInteractionMode(nextType === "Coding" ? "coding" : "text");
              }}
              className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
            >
              {interviewTypes.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>

          <label className="text-sm text-gray-600 dark:text-gray-300">
            Interview mode
            <select
              value={interviewType === "Coding" ? "coding" : interactionMode}
              disabled={interviewType === "Coding"}
              onChange={(event) => setInteractionMode(event.target.value)}
              className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2 disabled:opacity-60"
            >
              <option value="text">Text interview</option>
              <option value="voice">Voice interviewer</option>
              {interviewType === "Coding" && <option value="coding">Coding workspace</option>}
            </select>
          </label>

          <label className="text-sm text-gray-600 dark:text-gray-300">
            Difficulty
            <select
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value)}
              className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
            >
              {difficulties.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>

          <label className="text-sm text-gray-600 dark:text-gray-300">
            Number of questions
            <select
              value={totalQuestions}
              onChange={(event) => setTotalQuestions(Number(event.target.value))}
              className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
            >
              {questionCounts.map((count) => <option key={count} value={count}>{count}</option>)}
            </select>
          </label>

          <label className="text-sm text-gray-600 dark:text-gray-300">
            Focus topics (optional; recognized skills)
            <input
              value={focusText}
              onChange={(event) => setFocusText(event.target.value)}
              maxLength={400}
              placeholder="e.g. React, API design, SQL"
              className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
            />
            <span className="mt-1 block text-xs text-gray-400">
              Topics are matched against the supported skills list to keep provider prompts bounded.
            </span>
          </label>
        </div>

        {interviewType !== "Coding" && interactionMode === "voice" && (
          <section className="mt-5 rounded-lg border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
            <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="checkbox"
                checked={autoSpeakQuestions}
                onChange={(event) => setAutoSpeakQuestions(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                Automatically read each new question aloud
                <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                  This is off until you opt in. You can replay, pause, resume, or stop narration at any time.
                </span>
              </span>
            </label>
            <p className="mt-3 text-xs text-gray-600 dark:text-gray-300">
              Browser speech recognition may use browser-vendor services and may require an internet connection.
              No raw microphone recording is stored. You can always type or edit your transcript.
            </p>
          </section>
        )}

        {!isDemoUser ? (
          <section className="mt-8 border-t border-gray-100 dark:border-gray-700 pt-6">
            <h2 className="font-medium text-gray-800 dark:text-gray-100 mb-1">
              Optional personalization
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Resumes are processed locally in memory. Original files are not saved. Only recognized skills, languages, experience years, and project count are retained with this interview.
            </p>

            <label className="block text-sm text-gray-600 dark:text-gray-300 mb-4">
              Personalization mode
              <select
                value={personalizationMode}
                disabled={extracting}
                onChange={(event) => {
                  setPersonalizationMode(event.target.value);
                  setContext(null);
                }}
                className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
              >
                <option value="standard">Standard role-based</option>
                <option value="resume">Resume-based</option>
                <option value="job-description">Job description-based</option>
                <option value="combined">Combined resume and job description</option>
              </select>
            </label>

            {["resume", "combined"].includes(personalizationMode) && (
              <>
                <label className="block text-sm text-gray-600 dark:text-gray-300 mb-3">
                  Resume file (PDF, DOCX, TXT; up to 2 MB)
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    onChange={(event) => setResumeFile(event.target.files?.[0] || null)}
                    className="mt-1 block w-full text-sm"
                  />
                </label>

                <label className="block text-sm text-gray-600 dark:text-gray-300 mb-3">
                  Or paste resume text
                  <textarea
                    value={resumeText}
                    onChange={(event) => setResumeText(event.target.value)}
                    rows={4}
                    maxLength={20000}
                    placeholder="Paste up to 20,000 characters"
                    className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
                  />
                </label>
              </>
            )}

            {["job-description", "combined"].includes(personalizationMode) && (
              <label className="block text-sm text-gray-600 dark:text-gray-300 mb-3">
                Job description (up to 12,000 characters)
                <textarea
                  value={jobDescription}
                  onChange={(event) => setJobDescription(event.target.value)}
                  rows={5}
                  maxLength={12000}
                  placeholder="Paste the role description to identify required skills and competencies."
                  className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2"
                />
              </label>
            )}

            {personalizationMode !== "standard" && (
              <button
                type="button"
                onClick={previewContext}
                disabled={extracting}
                className="rounded-lg border border-indigo-300 text-indigo-700 dark:text-indigo-300 px-4 py-2 text-sm disabled:opacity-50"
              >
                {extracting ? "Extracting locally..." : "Extract and preview context"}
              </button>
            )}

            {context && (
              <div className="mt-5 space-y-4 rounded-lg bg-gray-50 dark:bg-gray-900 p-4">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                  Review extracted context · {context.personalizationMode.replace("-", " ")} mode
                </p>
                {context.resumeContext && contextFields.map(([field, label]) => (
                  <label key={field} className="block text-xs text-gray-600 dark:text-gray-300">
                    {label} (comma or line separated)
                    <textarea
                      value={(context.resumeContext[field] || []).join(", ")}
                      onChange={(event) => updateContextField("resumeContext", field, event.target.value)}
                      rows={field === "projects" || field === "experience" ? 3 : 2}
                      maxLength={1200}
                      className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 rounded-lg px-3 py-2"
                    />
                  </label>
                ))}
                {context.resumeContext && (
                  <label className="block text-xs text-gray-600 dark:text-gray-300">
                    Years of experience
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={context.resumeContext.experienceYears || 0}
                      onChange={(event) =>
                        setContext((previous) => ({
                          ...previous,
                          resumeContext: {
                            ...previous.resumeContext,
                            experienceYears: Number(event.target.value),
                          },
                        }))
                      }
                      className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 rounded-lg px-3 py-2"
                    />
                  </label>
                )}
                {context.jobDescriptionContext && (
                  <div className="space-y-3">
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      Detected role: {context.jobDescriptionContext.targetRole || "Not identified"} ·
                      Experience requirement: {context.jobDescriptionContext.experienceRequirement || "Not identified"}
                    </p>
                    {[
                      ["requiredSkills", "Required skills"],
                      ["technicalCompetencies", "Technical competencies"],
                      ["responsibilityAreas", "Responsibility areas"],
                      ["behavioralCompetencies", "Behavioral competencies"],
                    ].map(([field, label]) => (
                      <label key={field} className="block text-xs text-gray-600 dark:text-gray-300">
                        {label} (comma separated)
                        <textarea
                          value={(context.jobDescriptionContext[field] || []).join(", ")}
                          onChange={(event) => updateContextField("jobDescriptionContext", field, event.target.value)}
                          rows={2}
                          maxLength={800}
                          className="mt-1 w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 rounded-lg px-3 py-2"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        ) : (
          <p className="mt-6 text-sm text-amber-700 dark:text-amber-300">
            The public demo uses simulated questions and feedback. Resume and job description uploads are disabled.
          </p>
        )}

        <button
          type="submit"
          disabled={loading || extracting}
          className="mt-7 w-full bg-gradient-to-r from-indigo-500 to-blue-500 text-white rounded-lg py-2.5 text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
        >
          {loading ? "Starting..." : "Start Interview"}
        </button>
      </form>
    </main>
  );
}

export default InterviewSetup;
