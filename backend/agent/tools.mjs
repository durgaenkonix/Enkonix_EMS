import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { adminDb } from '../firebaseAdmin.mjs';

/**
 * Resolves which employee UID a tool is allowed to read.
 * Employees can ONLY read their own records; admins can read any specified employeeId or their own.
 */
function resolveScopedUserId(caller, requestedEmployeeId) {
  if (!requestedEmployeeId || requestedEmployeeId === caller.uid) {
    return { allowed: true, targetUid: caller.uid };
  }
  if (caller.role === 'admin') {
    return { allowed: true, targetUid: requestedEmployeeId };
  }
  return {
    allowed: false,
    error: `Permission denied: employees can only access their own records (requested ${requestedEmployeeId}).`,
  };
}

/**
 * Creates the 5 read-only HR agent tools bound to the verified caller context.
 * @param {{ uid: string; email: string; name: string; role: 'admin' | 'employee' }} caller
 */
export function createHRAgentTools(caller) {
  // 1. FAQ and policy search
  const faqPolicyTool = new DynamicStructuredTool({
    name: 'faq_policy_search',
    description:
      'Searches HR FAQs and company policies in Firestore to answer questions about leave policies, office hours, WFH, payroll, or general HR rules.',
    schema: z.object({
      query: z.string().describe('Keywords or question to search in HR FAQs'),
    }),
    func: async ({ query }) => {
      const snap = await adminDb.collection('faq').get();
      const terms = query
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 2);

      const matches = [];
      snap.forEach((doc) => {
        const data = doc.data();
        const text = `${data.question || ''} ${(data.keywords || []).join(' ')} ${data.answer || ''}`.toLowerCase();
        const score = terms.reduce((acc, t) => (text.includes(t) ? acc + 1 : acc), 0);
        if (score > 0 || !terms.length) {
          matches.push({
            question: data.question || 'FAQ',
            answer: String(data.answer || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
            score,
          });
        }
      });

      matches.sort((a, b) => b.score - a.score);
      if (matches.length === 0) {
        return JSON.stringify({
          found: false,
          message: 'No matching FAQ or policy entries found in Firestore.',
          results: [],
        });
      }
      return JSON.stringify({
        found: true,
        results: matches.slice(0, 3),
      });
    },
  });

  // 2. Attendance monthly summaries
  const attendanceTool = new DynamicStructuredTool({
    name: 'attendance_summary_read',
    description:
      'Reads monthly attendance summaries (present days, half days, absent days, total hours, LOP days) for the caller or (if admin) a specified employeeId.',
    schema: z.object({
      employeeId: z.string().nullish().describe('Optional employee UID (admin only; defaults to caller)'),
      month: z.string().nullish().describe('Optional YYYY-MM month filter, e.g. 2026-12'),
    }),
    func: async ({ employeeId, month }) => {
      const scope = resolveScopedUserId(caller, employeeId);
      if (!scope.allowed) {
        return JSON.stringify({ error: scope.error });
      }

      const snap = await adminDb
        .collection('attendanceSummary')
        .where('userId', '==', scope.targetUid)
        .get();

      const summaries = [];
      snap.forEach((doc) => {
        const d = doc.data();
        if (!month || d.month === month || doc.id.endsWith(`_${month}`)) {
          summaries.push({
            month: d.month || doc.id.split('_').pop(),
            presentDays: d.presentDays ?? 0,
            halfDays: d.halfDays ?? 0,
            absentDays: d.absentDays ?? 0,
            totalWorkingDays: d.totalWorkingDays ?? 0,
            totalHours: d.totalHours ?? '0h 0m',
            leavesTaken: d.leavesTaken ?? 0,
            lopDays: d.lopDays ?? 0,
          });
        }
      });

      if (summaries.length === 0) {
        return JSON.stringify({
          found: false,
          targetUid: scope.targetUid,
          message: 'No attendance summary records found.',
          summaries: [],
        });
      }
      return JSON.stringify({ found: true, targetUid: scope.targetUid, summaries });
    },
  });

  // 3. Leave balance and request status
  const leaveTool = new DynamicStructuredTool({
    name: 'leave_status_read',
    description:
      'Reads leave requests (pending, accepted, rejected) and remaining leave balance for the caller or (if admin) a specified employeeId.',
    schema: z.object({
      employeeId: z.string().nullish().describe('Optional employee UID (admin only; defaults to caller)'),
    }),
    func: async ({ employeeId }) => {
      const scope = resolveScopedUserId(caller, employeeId);
      if (!scope.allowed) {
        return JSON.stringify({ error: scope.error });
      }

      const snap = await adminDb
        .collection('leaveManage')
        .where('userId', '==', scope.targetUid)
        .get();

      const requests = [];
      let acceptedCount = 0;
      let pendingCount = 0;
      snap.forEach((doc) => {
        const d = doc.data();
        if (d.status === 'accepted') acceptedCount++;
        if (d.status === 'pending') pendingCount++;
        requests.push({
          date: d.date,
          leaveType: d.leaveType || 'Leave',
          status: d.status || 'pending',
          reason: d.reason || '',
          hrComment: d.hrComment || '',
        });
      });

      const annualAllowance = 18;
      return JSON.stringify({
        found: requests.length > 0,
        targetUid: scope.targetUid,
        annualAllowance,
        acceptedLeaves: acceptedCount,
        pendingRequests: pendingCount,
        estimatedRemainingBalance: Math.max(0, annualAllowance - acceptedCount),
        recentRequests: requests.slice(0, 10),
        message: requests.length === 0 ? 'No leave requests found for this user.' : undefined,
      });
    },
  });

  // 4. Tasks assigned work and progress
  const tasksTool = new DynamicStructuredTool({
    name: 'tasks_progress_read',
    description:
      'Reads assigned tasks and their completion status/progress for the caller or (if admin) a specified employeeId.',
    schema: z.object({
      employeeId: z.string().nullish().describe('Optional employee UID (admin only; defaults to caller)'),
    }),
    func: async ({ employeeId }) => {
      const scope = resolveScopedUserId(caller, employeeId);
      if (!scope.allowed) {
        return JSON.stringify({ error: scope.error });
      }

      const snap = await adminDb
        .collection('tasks')
        .where('assigned_to', '==', scope.targetUid)
        .get();

      const tasks = [];
      let completed = 0;
      let inProgress = 0;
      let pending = 0;
      snap.forEach((doc) => {
        const d = doc.data();
        const status = String(d.status || 'pending').toLowerCase();
        if (status === 'completed' || status === 'done') completed++;
        else if (status.includes('progress')) inProgress++;
        else pending++;
        tasks.push({
          id: doc.id,
          title: d.title || 'Untitled Task',
          status: d.status || 'pending',
          priority: d.priority || 'medium',
          dueDate: d.due_date || d.dueDate || null,
        });
      });

      return JSON.stringify({
        found: tasks.length > 0,
        targetUid: scope.targetUid,
        summary: { total: tasks.length, completed, inProgress, pending },
        tasks: tasks.slice(0, 15),
        message: tasks.length === 0 ? 'No tasks assigned.' : undefined,
      });
    },
  });

  // 5. Career and learning paths/courses
  const careerLearningTool = new DynamicStructuredTool({
    name: 'career_learning_read',
    description:
      'Reads training courses, enrollments, and employee role/department info to suggest career paths and learning courses.',
    schema: z.object({
      employeeId: z.string().nullish().describe('Optional employee UID (admin only; defaults to caller)'),
    }),
    func: async ({ employeeId }) => {
      const scope = resolveScopedUserId(caller, employeeId);
      if (!scope.allowed) {
        return JSON.stringify({ error: scope.error });
      }

      const [empSnap, trainingSnap, enrollSnap] = await Promise.all([
        adminDb.collection('employees').doc(scope.targetUid).get(),
        adminDb.collection('training').limit(10).get(),
        adminDb.collection('trainingEnrollments').where('userId', '==', scope.targetUid).get(),
      ]);

      const employee = empSnap.exists ? empSnap.data() : null;
      const availableCourses = [];
      trainingSnap.forEach((d) => {
        const data = d.data();
        availableCourses.push({
          id: d.id,
          title: data.title || data.courseName || 'Course',
          category: data.category || 'General',
          duration: data.duration || 'Self-paced',
        });
      });

      const enrolledCourses = [];
      enrollSnap.forEach((d) => {
        const data = d.data();
        enrolledCourses.push({
          courseId: data.courseId,
          title: data.courseTitle || data.title || 'Enrolled Course',
          progress: data.progress ?? 0,
          status: data.status || 'enrolled',
        });
      });

      return JSON.stringify({
        found: Boolean(employee || availableCourses.length || enrolledCourses.length),
        targetUid: scope.targetUid,
        department: employee?.department || 'Not specified',
        designation: employee?.designation || employee?.role || caller.role,
        enrolledCourses,
        availableCourses,
        message:
          !availableCourses.length && !enrolledCourses.length
            ? 'No training courses or enrollments found in Firestore.'
            : undefined,
      });
    },
  });

  return [faqPolicyTool, attendanceTool, leaveTool, tasksTool, careerLearningTool];
}

/**
 * Creates 4 additional read-only, permission-checked LangChain tools for
 * AI Analytics Dashboard insights and Complaint/Feedback triage.
 * @param {{ uid: string; email: string; name: string; role: 'admin' | 'employee' }} caller
 */
export function createAnalyticsAgentTools(caller) {
  // 6. Employee profile, salary & performance review read
  const employeeProfileTool = new DynamicStructuredTool({
    name: 'employee_profile_read',
    description:
      'Reads an employee profile (department, designation, join date, salary/LPA) and recent performance reviews for the caller or (if admin) a specified employeeId.',
    schema: z.object({
      employeeId: z.string().nullish().describe('Optional employee UID (admin only; defaults to caller)'),
    }),
    func: async ({ employeeId }) => {
      const scope = resolveScopedUserId(caller, employeeId);
      if (!scope.allowed) {
        return JSON.stringify({ error: scope.error });
      }

      const [empSnap, userSnap, perfSnap] = await Promise.all([
        adminDb.collection('employees').doc(scope.targetUid).get(),
        adminDb.collection('users').doc(scope.targetUid).get(),
        adminDb.collection('performanceReviews').where('employeeId', '==', scope.targetUid).get(),
      ]);

      const emp = empSnap.exists ? empSnap.data() : {};
      const usr = userSnap.exists ? userSnap.data() : {};
      const reviews = [];
      perfSnap.forEach((d) => {
        const r = d.data();
        reviews.push({
          cycle: r.cycle || r.reviewPeriod || d.id,
          rating: r.rating ?? r.overallScore ?? null,
          status: r.status || 'completed',
          comments: r.comments || r.summary || '',
        });
      });

      return JSON.stringify({
        found: empSnap.exists || userSnap.exists || reviews.length > 0,
        targetUid: scope.targetUid,
        name: emp.name || emp.fullName || usr.fullName || usr.name || 'Employee',
        department: emp.department || usr.department || 'Not specified',
        designation: emp.designation || emp.role || usr.role || 'Employee',
        lpa: emp.lpa ?? emp.salary ?? null,
        joinDate: emp.joinDate || emp.joiningDate || null,
        performanceReviews: reviews.slice(0, 5),
      });
    },
  });

  // 7. Department roster, workload & leave overlap (admin only)
  const departmentRosterTool = new DynamicStructuredTool({
    name: 'department_roster_read',
    description:
      'Reads department-wide employee roster, active task counts, and pending/accepted leave requests for team compatibility, workload balancing, and conflict prediction (admin only).',
    schema: z.object({
      department: z.string().describe('Department name, e.g. Engineering, Design, Marketing'),
    }),
    func: async ({ department }) => {
      if (caller.role !== 'admin') {
        return JSON.stringify({
          error: 'Permission denied: department_roster_read requires admin role.',
        });
      }

      const [empSnap, taskSnap, leaveSnap] = await Promise.all([
        adminDb.collection('employees').where('department', '==', department).get(),
        adminDb.collection('tasks').get(),
        adminDb.collection('leaveManage').get(),
      ]);

      const members = [];
      const memberIds = new Set();
      empSnap.forEach((d) => {
        const e = d.data();
        memberIds.add(d.id);
        members.push({
          uid: d.id,
          name: e.name || e.fullName || e.email || d.id,
          designation: e.designation || 'Employee',
        });
      });

      const taskCounts = {};
      taskSnap.forEach((d) => {
        const t = d.data();
        if (t.assigned_to && memberIds.has(t.assigned_to)) {
          const st = String(t.status || 'pending').toLowerCase();
          if (st !== 'completed' && st !== 'done') {
            taskCounts[t.assigned_to] = (taskCounts[t.assigned_to] || 0) + 1;
          }
        }
      });

      const leaves = [];
      leaveSnap.forEach((d) => {
        const l = d.data();
        if (l.userId && memberIds.has(l.userId)) {
          leaves.push({
            userId: l.userId,
            date: l.date,
            status: l.status || 'pending',
            leaveType: l.leaveType || 'Leave',
          });
        }
      });

      return JSON.stringify({
        found: members.length > 0,
        department,
        memberCount: members.length,
        members: members.map((m) => ({ ...m, activeTasks: taskCounts[m.uid] || 0 })),
        recentLeaves: leaves.slice(0, 20),
      });
    },
  });

  // 8. Complaints & feedback read
  const complaintsFeedbackTool = new DynamicStructuredTool({
    name: 'complaints_feedback_read',
    description:
      'Reads submitted complaints and feedback records for the caller or (if admin) a specified employeeId or recent tickets.',
    schema: z.object({
      employeeId: z.string().nullish().describe('Optional employee UID (admin only; defaults to caller)'),
    }),
    func: async ({ employeeId }) => {
      const scope = resolveScopedUserId(caller, employeeId);
      if (!scope.allowed) {
        return JSON.stringify({ error: scope.error });
      }

      const snap = await adminDb
        .collection('complaints')
        .where('userId', '==', scope.targetUid)
        .get();

      const items = [];
      snap.forEach((d) => {
        const c = d.data();
        items.push({
          id: d.id,
          subject: c.subject || 'Complaint',
          description: c.description || '',
          status: c.status || 'pending',
          date: c.date || c.submittedOn || null,
        });
      });

      return JSON.stringify({
        found: items.length > 0,
        targetUid: scope.targetUid,
        complaints: items.slice(0, 10),
      });
    },
  });

  // 9. Shift & work location schedule read
  const shiftScheduleTool = new DynamicStructuredTool({
    name: 'shift_schedule_read',
    description:
      'Reads shift assignments and work location configurations for the caller or (if admin) a specified employeeId.',
    schema: z.object({
      employeeId: z.string().nullish().describe('Optional employee UID (admin only; defaults to caller)'),
    }),
    func: async ({ employeeId }) => {
      const scope = resolveScopedUserId(caller, employeeId);
      if (!scope.allowed) {
        return JSON.stringify({ error: scope.error });
      }

      const [shiftSnap, locSnap] = await Promise.all([
        adminDb.collection('shiftAssignments').where('userId', '==', scope.targetUid).get(),
        adminDb.collection('workLocations').where('userId', '==', scope.targetUid).get(),
      ]);

      const shifts = [];
      shiftSnap.forEach((d) => shifts.push({ id: d.id, ...d.data() }));
      const locations = [];
      locSnap.forEach((d) => locations.push({ id: d.id, ...d.data() }));

      return JSON.stringify({
        found: shifts.length > 0 || locations.length > 0,
        targetUid: scope.targetUid,
        shifts: shifts.slice(0, 10),
        workLocations: locations.slice(0, 10),
      });
    },
  });

  return [employeeProfileTool, departmentRosterTool, complaintsFeedbackTool, shiftScheduleTool];
}

/**
 * Returns all 9 read-only permission-checked LangChain tools (5 HR + 4 Analytics/Triage).
 * @param {{ uid: string; email: string; name: string; role: 'admin' | 'employee' }} caller
 */
export function createAllAgentTools(caller) {
  return [...createHRAgentTools(caller), ...createAnalyticsAgentTools(caller)];
}
