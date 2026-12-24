import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHRAgentTools } from '../../backend/agent/tools.mjs';
import { runHRAgent, runSingleGroqCall } from '../../backend/agent/hrAgent.mjs';

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const BACKEND = 'http://127.0.0.1:8787';

let adminToken, adminUid, empToken, empUid;

async function signIn(email, password) {
  const res = await fetch(`${AUTH}/accounts:signInWithPassword?key=fake-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  assert.equal(res.ok, true, `Failed to sign in ${email}`);
  const data = await res.json();
  return { idToken: data.idToken, uid: data.localId };
}

before(async () => {
  const a = await signIn('hr@enkonix.in', 'password123');
  const e = await signIn('emp.rbac@enkonix.com', 'password123');
  adminToken = a.idToken;
  adminUid = a.uid;
  empToken = e.idToken;
  empUid = e.uid;
});

describe('LangChain HR Agent & 5 Read-Only Tools', () => {
  it('defines all 5 expected tools', () => {
    const tools = createHRAgentTools({ uid: empUid, email: 'emp.rbac@enkonix.com', name: 'Emp', role: 'employee' });
    const names = tools.map((t) => t.name);
    assert.deepEqual(names, [
      'faq_policy_search',
      'attendance_summary_read',
      'leave_status_read',
      'tasks_progress_read',
      'career_learning_read',
    ]);
  });

  it('enforces employee permission boundaries on cross-user reads', async () => {
    const tools = createHRAgentTools({ uid: empUid, email: 'emp.rbac@enkonix.com', name: 'Emp', role: 'employee' });
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

    for (const toolName of ['attendance_summary_read', 'leave_status_read', 'tasks_progress_read', 'career_learning_read']) {
      const raw = await byName[toolName].invoke({ employeeId: adminUid });
      const parsed = JSON.parse(raw);
      assert.match(parsed.error || '', /Permission denied/i, `${toolName} should deny cross-user read`);
    }
  });

  it('allows admin to query another employee record via tools', async () => {
    const tools = createHRAgentTools({ uid: adminUid, email: 'hr@enkonix.in', name: 'Admin', role: 'admin' });
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    const raw = await byName.leave_status_read.invoke({ employeeId: empUid });
    const parsed = JSON.parse(raw);
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.targetUid, empUid);
  });

  it('runs HR agent and single-call sentiment/explain functions', async () => {
    const agentRes = await runHRAgent({
      question: 'What is my leave balance?',
      caller: { uid: empUid, email: 'emp.rbac@enkonix.com', name: 'Emp', role: 'employee' },
    });
    assert.ok(agentRes.answer.length > 0);
    assert.ok(agentRes.toolsUsed.includes('leave_status_read'));

    const sent = await runSingleGroqCall({ task: 'sentiment', payload: { text: 'There is an angry delay issue' } });
    assert.equal(sent.sentiment, 'negative');
  });

  it('secures backend HTTP endpoints with Firebase ID token auth', async () => {
    const health = await fetch(`${BACKEND}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.model, 'openai/gpt-oss-120b');

    const unauth = await fetch(`${BACKEND}/api/ai/agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'leave balance' }),
    });
    assert.equal(unauth.status, 401);

    const authRes = await fetch(`${BACKEND}/api/ai/agent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${empToken}`,
      },
      body: JSON.stringify({ question: 'What is my attendance summary?' }),
    });
    assert.equal(authRes.status, 200);
    const body = await authRes.json();
    assert.ok(body.toolsUsed.includes('attendance_summary_read'));
    assert.ok(body.disclosure.includes('openai/gpt-oss-120b'));
  });
});
