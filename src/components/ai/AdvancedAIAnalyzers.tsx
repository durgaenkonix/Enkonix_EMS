import React, { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../lib/firebase";
import {
  analyzeTeamCompatibility,
  optimizeProductivity,
  analyzeSkillsGap,
  predictTeamConflicts,
  recommendLearningPath,
} from "../../lib/aiUtils";
import { explainAIMetric } from "../../lib/aiClient";
import AgenticInsightsPanel from "./AgenticInsightsPanel";
import { Sparkles, Users, Zap, Target, AlertTriangle, BookOpen } from "lucide-react";

type Mode =
  | "team-compatibility"
  | "productivity-optimizer"
  | "skills-gap"
  | "team-conflicts"
  | "learning-path";

const DEPARTMENTS = [
  "Engineering",
  "Design",
  "Product",
  "Marketing",
  "Sales",
  "Human Resources",
  "Operations",
];

const TITLES: Record<Mode, { title: string; subtitle: string; scope: "department" | "employee" }> = {
  "team-compatibility": {
    title: "Team Compatibility Analyzer",
    subtitle: "Analyze department collaboration balance and team synergy from Firestore records.",
    scope: "department",
  },
  "productivity-optimizer": {
    title: "Productivity Optimizer",
    subtitle: "Evaluate task completion, attendance efficiency, and focus recommendations.",
    scope: "employee",
  },
  "skills-gap": {
    title: "Skills Gap Analyzer",
    subtitle: "Compare current employee capabilities against role expectations.",
    scope: "employee",
  },
  "team-conflicts": {
    title: "Team Conflicts Predictor",
    subtitle: "Identify workload imbalance or leave overlap risks at the department level.",
    scope: "department",
  },
  "learning-path": {
    title: "Learning Path Recommender",
    subtitle: "Generate structured training and upskilling paths based on role and gaps.",
    scope: "employee",
  },
};

export const AdvancedAIAnalyzer: React.FC<{ mode: Mode }> = ({ mode }) => {
  const meta = TITLES[mode];
  const [employees, setEmployees] = useState<{ id: string; name: string; department?: string }[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("Engineering");
  const [result, setResult] = useState<any>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setResult(null);
    setExplanation(null);
    setError(null);
  }, [mode]);

  useEffect(() => {
    if (meta.scope !== "employee") return;
    getDocs(collection(db, "employees"))
      .then((snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          name: d.data().name || d.data().fullName || d.data().email || d.id,
          department: d.data().department,
        }));
        setEmployees(list);
        if (list.length > 0 && !selectedEmployee) {
          setSelectedEmployee(list[0].id);
        }
      })
      .catch(() => {});
  }, [meta.scope, selectedEmployee]);

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    setExplanation(null);
    try {
      let res: any;
      if (mode === "team-compatibility") {
        res = await analyzeTeamCompatibility(selectedDepartment);
      } else if (mode === "team-conflicts") {
        res = await predictTeamConflicts(selectedDepartment);
      } else {
        if (!selectedEmployee) {
          throw new Error("Please select an employee first (no employees found in Firestore).");
        }
        if (mode === "productivity-optimizer") {
          res = await optimizeProductivity(selectedEmployee);
        } else if (mode === "skills-gap") {
          res = await analyzeSkillsGap(selectedEmployee);
        } else {
          res = await recommendLearningPath(selectedEmployee);
        }
      }
      setResult(res);
    } catch (err: any) {
      setError(err?.message || "Analysis failed");
    } finally {
      setLoading(false);
    }
  };

  const handleExplain = async () => {
    if (!result) return;
    setExplaining(true);
    try {
      const exp = await explainAIMetric(meta.title, result);
      setExplanation(exp.result || exp.explanation || "No explanation returned.");
    } catch (err: any) {
      setExplanation(`Could not generate AI explanation: ${err?.message || "Unknown error"}`);
    } finally {
      setExplaining(false);
    }
  };

  const Icon =
    mode === "team-compatibility"
      ? Users
      : mode === "productivity-optimizer"
      ? Zap
      : mode === "skills-gap"
      ? Target
      : mode === "team-conflicts"
      ? AlertTriangle
      : BookOpen;

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
      <div className="flex items-center gap-3 mb-2">
        <Icon className="w-7 h-7 text-brand-600" />
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">{meta.title}</h2>
      </div>
      <p className="text-slate-600 dark:text-slate-400 mb-6">{meta.subtitle}</p>

      <div className="flex flex-wrap gap-3 items-end mb-6">
        {meta.scope === "department" ? (
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Department
            </label>
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="border rounded-lg px-3 py-2 bg-white dark:bg-slate-700 dark:text-white"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Employee
            </label>
            <select
              value={selectedEmployee}
              onChange={(e) => setSelectedEmployee(e.target.value)}
              className="border rounded-lg px-3 py-2 bg-white dark:bg-slate-700 dark:text-white min-w-[220px]"
            >
              {employees.length === 0 ? (
                <option value="">No employees found</option>
              ) : (
                employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        <button
          onClick={handleAnalyze}
          disabled={loading}
          className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 disabled:opacity-50"
        >
          {loading ? "Analyzing..." : "Run Analysis"}
        </button>

        {result && (
          <button
            onClick={handleExplain}
            disabled={explaining}
            className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 disabled:opacity-50 flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            {explaining ? "Explaining..." : "Explain with Groq AI"}
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 rounded-lg text-sm">
          {error}
        </div>
      )}

      {explanation && (
        <div className="p-4 mb-4 bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-700 rounded-lg text-sm text-slate-800 dark:text-slate-200">
          <div className="font-semibold text-brand-700 dark:text-brand-300 mb-1">
            Groq AI Explanation
          </div>
          {explanation}
        </div>
      )}

      {result && (
        <>
          <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <h3 className="font-semibold text-slate-800 dark:text-white mb-2">Analysis Output</h3>
            <pre className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap overflow-x-auto">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>
          <AgenticInsightsPanel
            feature={mode}
            employeeId={meta.scope === "employee" ? selectedEmployee : undefined}
            department={meta.scope === "department" ? selectedDepartment : undefined}
            metrics={result}
          />
        </>
      )}
    </div>
  );
};

export default AdvancedAIAnalyzer;
