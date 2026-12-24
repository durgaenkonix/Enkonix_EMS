import { ChatGroq } from '@langchain/groq';
import { HumanMessage, SystemMessage, ToolMessage } from '@langchain/core/messages';
import { createHRAgentTools } from './tools.mjs';

export const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

const SYSTEM_PROMPT = `You are the ENKONIX EMS HR Agent.
Rules:
1. Understand the user's HR question and pick the appropriate read-only tool(s):
   - faq_policy_search: HR FAQs and company policies
   - attendance_summary_read: monthly attendance summaries
   - leave_status_read: leave balance and request status
   - tasks_progress_read: assigned tasks and progress
   - career_learning_read: career paths and training courses
2. Answer ONLY from what the tools return. Never invent numbers, policies, or employee data.
3. If a tool returns found: false or missing data, explicitly say that the data is missing.
4. Respect permission boundaries: never reveal data if a tool returns a permission error.
5. Keep answers concise, accurate, and helpful.`;

function createGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  return new ChatGroq({
    apiKey,
    model: GROQ_MODEL,
    temperature: 0,
    maxRetries: 2,
    timeout: 20000,
  });
}

/**
 * Deterministic fallback when GROQ_API_KEY is not configured in local dev.
 * Routes the question to the matching LangChain tool(s) and formats their output.
 */
async function runLocalToolFallback(question, tools) {
  const q = question.toLowerCase();
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
  const toolsUsed = [];
  const observations = [];

  const invokeTool = async (name, args) => {
    const tool = byName[name];
    if (!tool) return;
    toolsUsed.push(name);
    const raw = await tool.invoke(args);
    observations.push({ tool: name, data: JSON.parse(raw) });
  };

  if (/\b(attendance|present|absent|hours|lop|working days)\b/.test(q)) {
    await invokeTool('attendance_summary_read', {});
  }
  if (/\b(leave|vacation|sick|casual|balance|holiday)\b/.test(q)) {
    await invokeTool('leave_status_read', {});
  }
  if (/\b(task|project|work|assigned|progress|deadline)\b/.test(q)) {
    await invokeTool('tasks_progress_read', {});
  }
  if (/\b(career|learning|course|training|skill|path|promotion)\b/.test(q)) {
    await invokeTool('career_learning_read', {});
  }
  if (toolsUsed.length === 0 || /\b(faq|policy|rule|office|wfh|payroll|hr)\b/.test(q)) {
    await invokeTool('faq_policy_search', { query: question });
  }

  const lines = [];
  for (const obs of observations) {
    const d = obs.data;
    if (d.error) {
      lines.push(d.error);
      continue;
    }
    if (obs.tool === 'faq_policy_search') {
      if (d.found && d.results?.length) {
        lines.push(`**${d.results[0].question}**: ${d.results[0].answer}`);
      } else {
        lines.push('No matching HR FAQ or policy was found in the database.');
      }
    } else if (obs.tool === 'attendance_summary_read') {
      if (d.found && d.summaries?.length) {
        const s = d.summaries[0];
        lines.push(
          `Attendance (${s.month}): ${s.presentDays} present, ${s.halfDays} half-days, ${s.absentDays} absent, total ${s.totalHours}.`
        );
      } else {
        lines.push('No attendance summary records were found for your account.');
      }
    } else if (obs.tool === 'leave_status_read') {
      lines.push(
        `Leave summary: ${d.acceptedLeaves} accepted, ${d.pendingRequests} pending, estimated remaining balance ${d.estimatedRemainingBalance}/${d.annualAllowance} days.`
      );
    } else if (obs.tool === 'tasks_progress_read') {
      if (d.found) {
        lines.push(
          `Tasks: ${d.summary.total} total (${d.summary.completed} completed, ${d.summary.inProgress} in progress, ${d.summary.pending} pending).`
        );
      } else {
        lines.push('No tasks are currently assigned to your account.');
      }
    } else if (obs.tool === 'career_learning_read') {
      if (d.availableCourses?.length || d.enrolledCourses?.length) {
        const titles = d.availableCourses.slice(0, 3).map((c) => c.title).join(', ');
        lines.push(
          `Career & Learning (${d.designation}): ${d.enrolledCourses.length} enrolled course(s). Available courses: ${titles || 'None'}.`
        );
      } else {
        lines.push('No training courses or career records were found in the database.');
      }
    }
  }

  return {
    answer: lines.join('\n\n'),
    toolsUsed,
    mode: 'local-tool-fallback',
    model: GROQ_MODEL,
  };
}

/**
 * Runs the single LangChain HR Agent powered by Groq (openai/gpt-oss-120b).
 */
export async function runHRAgent({ question, caller }) {
  const tools = createHRAgentTools(caller);
  const llm = createGroqClient();

  if (!llm) {
    return runLocalToolFallback(question, tools);
  }

  const toolMap = Object.fromEntries(tools.map((t) => [t.name, t]));
  const modelWithTools = llm.bindTools(tools);
  const messages = [
    new SystemMessage(
      `${SYSTEM_PROMPT}\nAuthenticated caller: uid=${caller.uid}, role=${caller.role}, name=${caller.name}.`
    ),
    new HumanMessage(question),
  ];

  const toolsUsed = [];
  for (let step = 0; step < 5; step++) {
    const response = await modelWithTools.invoke(messages);
    messages.push(response);

    const toolCalls = response.tool_calls || [];
    if (toolCalls.length === 0) {
      return {
        answer: typeof response.content === 'string' ? response.content : JSON.stringify(response.content),
        toolsUsed,
        mode: 'langchain-groq',
        model: GROQ_MODEL,
      };
    }

    for (const call of toolCalls) {
      toolsUsed.push(call.name);
      const tool = toolMap[call.name];
      const output = tool
        ? await tool.invoke(call.args || {})
        : JSON.stringify({ error: `Unknown tool: ${call.name}` });
      messages.push(
        new ToolMessage({
          tool_call_id: call.id || call.name,
          content: typeof output === 'string' ? output : JSON.stringify(output),
        })
      );
    }
  }

  return {
    answer: 'I reached the maximum tool-call steps without completing a final answer.',
    toolsUsed,
    mode: 'langchain-groq',
    model: GROQ_MODEL,
  };
}

/**
 * Single Groq model call for complaint sentiment or score explanation.
 */
export async function runSingleGroqCall({ task, payload }) {
  const llm = createGroqClient();
  if (!llm) {
    if (task === 'sentiment') {
      const text = String(payload?.text || '').toLowerCase();
      const negative = /(angry|frustrated|unfair|broken|issue|problem|harass|bad|terrible|delay)/.test(text);
      const positive = /(great|good|happy|thank|appreciate|smooth|helpful)/.test(text);
      return {
        sentiment: negative ? 'negative' : positive ? 'positive' : 'neutral',
        urgency: negative ? 'high' : 'normal',
        summary: negative
          ? 'Detected concern or dissatisfaction; recommend HR follow-up.'
          : 'No strong negative indicators detected.',
        mode: 'local-fallback',
        model: GROQ_MODEL,
      };
    }
    return {
      explanation: `Score summary for ${payload?.metric || 'HR metric'}: calculated deterministically from Firestore records. Configure GROQ_API_KEY for natural-language narrative explanations via ${GROQ_MODEL}.`,
      mode: 'local-fallback',
      model: GROQ_MODEL,
    };
  }

  const prompt =
    task === 'sentiment'
      ? `Analyze the sentiment of this HR complaint/feedback. Return concise JSON with keys: sentiment (positive|neutral|negative), urgency (low|normal|high), summary (1 sentence).\nText: ${JSON.stringify(payload?.text || '')}`
      : `Explain this code-calculated HR analytics result in 2-3 clear sentences for an HR manager. Do not invent numbers.\nMetric: ${payload?.metric}\nData: ${JSON.stringify(payload?.data || {})}`;

  const res = await llm.invoke([new HumanMessage(prompt)]);
  const content = typeof res.content === 'string' ? res.content : JSON.stringify(res.content);
  return {
    result: content,
    mode: 'langchain-groq',
    model: GROQ_MODEL,
  };
}
