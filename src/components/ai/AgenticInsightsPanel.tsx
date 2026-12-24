import React, { useEffect, useState } from "react";
import { Bot, Sparkles, Wrench } from "lucide-react";
import { AnalyticsAgentResponse, runAgenticAnalysis } from "../../lib/aiClient";

interface AgenticInsightsPanelProps {
  feature: string;
  employeeId?: string;
  department?: string;
  metrics: unknown;
}

/**
 * Shared LangChain Agentic Insights panel rendered across all 14 AI Dashboard analyzers.
 * Triggers /api/ai/analyze-agent once metrics are available and displays tools invoked,
 * execution mode, and grounded agent synthesis.
 */
const AgenticInsightsPanel: React.FC<AgenticInsightsPanelProps> = ({
  feature,
  employeeId,
  department,
  metrics,
}) => {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AnalyticsAgentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAgent = async () => {
    if (!metrics) return;
    setLoading(true);
    setError(null);
    try {
      const res = await runAgenticAnalysis({
        feature,
        employeeId,
        department,
        metrics,
      });
      setResponse(res);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Agent backend unavailable";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setResponse(null);
    setError(null);
    if (metrics) {
      void runAgent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feature, employeeId, department, metrics]);

  if (!metrics) return null;

  return (
    <div className="mt-6 rounded-xl border border-brand-200 dark:border-brand-800/60 bg-brand-50/60 dark:bg-brand-950/20 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-brand-600 dark:text-brand-400" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            LangChain Agentic Insights
          </h3>
          {response && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 font-medium">
              {response.model} ({response.mode})
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={runAgent}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {loading ? "Running Agent..." : "Re-run Agent"}
        </button>
      </div>

      {loading && (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Invoking LangChain tools against live Firestore records...
        </p>
      )}

      {error && !loading && (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          Agentic synthesis unavailable ({error}). Showing deterministic metrics above.
        </p>
      )}

      {response && !loading && (
        <div className="space-y-3">
          <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line">
            {response.analysis}
          </p>
          {response.toolsUsed && response.toolsUsed.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-brand-200/70 dark:border-brand-800/40">
              <Wrench className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span className="text-xs text-slate-500 dark:text-slate-400">Tools invoked:</span>
              {Array.from(new Set(response.toolsUsed)).map((t) => (
                <span
                  key={t}
                  className="text-xs px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-mono"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AgenticInsightsPanel;
