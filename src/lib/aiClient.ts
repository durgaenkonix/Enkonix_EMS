import { auth } from "./firebase";

export interface HRAgentResponse {
  answer: string;
  toolsUsed: string[];
  mode: string;
  model: string;
  disclosure?: string;
}

export interface ExplainResponse {
  explanation?: string;
  result?: string;
  toolsUsed?: string[];
  mode: string;
  model: string;
}

export interface AnalyticsAgentResponse {
  analysis: string;
  toolsUsed: string[];
  mode: string;
  model: string;
  disclosure?: string;
}

export interface ComplaintTriageResponse {
  sentiment: string;
  urgency: string;
  summary: string;
  recommendedAction?: string;
  toolsUsed?: string[];
  mode: string;
  model: string;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be signed in to use AI features.");
  }
  const token = await user.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function askHRAgent(question: string): Promise<HRAgentResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/ai/agent", {
    method: "POST",
    headers,
    body: JSON.stringify({ question }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Agent request failed (${res.status})`);
  }
  return data;
}

export async function explainAIMetric(metric: string, data: unknown): Promise<ExplainResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/ai/explain", {
    method: "POST",
    headers,
    body: JSON.stringify({ metric, data }),
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(body?.error || `Explain request failed (${res.status})`);
  }
  return body;
}

export async function analyzeComplaintSentimentAI(
  text: string,
  options?: { subject?: string; employeeId?: string }
): Promise<ComplaintTriageResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/ai/sentiment", {
    method: "POST",
    headers,
    body: JSON.stringify({
      text,
      subject: options?.subject,
      employeeId: options?.employeeId,
    }),
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(body?.error || `Sentiment request failed (${res.status})`);
  }
  return body;
}

export async function runAgenticAnalysis(params: {
  feature: string;
  employeeId?: string;
  department?: string;
  metrics: unknown;
}): Promise<AnalyticsAgentResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/ai/analyze-agent", {
    method: "POST",
    headers,
    body: JSON.stringify(params),
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(body?.error || `Analytics agent request failed (${res.status})`);
  }
  return body;
}
