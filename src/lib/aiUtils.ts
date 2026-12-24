import { doc, getDoc, getDocs, collection, query, where, orderBy, limit } from "firebase/firestore";
import { db } from "./firebase";

// Types for AI analysis
export interface AttendancePattern {
  employeeId: string;
  name: string;
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  earlyLeaves: number;
  averageWorkHours: number;
  consistency: number; // 0-100 score
  trend: 'improving' | 'declining' | 'stable';
  riskLevel: 'low' | 'medium' | 'high';
}

export interface SalaryOptimization {
  employeeId: string;
  name: string;
  currentSalary: number;
  marketAverage: number;
  performanceScore: number;
  recommendation: 'increase' | 'decrease' | 'maintain';
  suggestedAmount: number;
  reasoning: string;
  factors: string[];
}

export interface PerformancePrediction {
  employeeId: string;
  name: string;
  currentPerformance: number;
  predictedPerformance: number;
  confidence: number;
  factors: string[];
  recommendations: string[];
  riskFactors: string[];
}

export interface WorkloadAnalysis {
  department: string;
  totalEmployees: number;
  averageWorkload: number;
  overloadedEmployees: string[];
  underutilizedEmployees: string[];
  recommendations: string[];
  optimalDistribution: Record<string, number>;
}

export interface EngagementMetrics {
  employeeId: string;
  name: string;
  attendanceScore: number;
  projectParticipation: number;
  feedbackScore: number;
  overallEngagement: number;
  recommendations: string[];
  riskLevel: 'low' | 'medium' | 'high';
}

// New AI Types
export interface SentimentAnalysis {
  employeeId: string;
  name: string;
  overallSentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number; // -100 to 100
  keyTopics: string[];
  sentimentTrend: 'improving' | 'declining' | 'stable';
  recommendations: string[];
  riskFactors: string[];
}

export interface CareerPathPrediction {
  employeeId: string;
  name: string;
  currentRole: string;
  predictedNextRole: string;
  timeToPromotion: number; // months
  confidence: number;
  requiredSkills: string[];
  skillGaps: string[];
  developmentPlan: string[];
  readinessScore: number;
}

export interface TeamCompatibilityAnalysis {
  teamId: string;
  teamName: string;
  compatibilityScore: number;
  teamDynamics: {
    collaboration: number;
    communication: number;
    conflictResolution: number;
    productivity: number;
  };
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  optimalTeamSize: number;
}

export interface ProductivityOptimization {
  employeeId: string;
  name: string;
  currentProductivity: number;
  optimalProductivity: number;
  productivityFactors: {
    timeManagement: number;
    focus: number;
    collaboration: number;
    skills: number;
  };
  bottlenecks: string[];
  optimizationStrategies: string[];
  expectedImprovement: number;
}

export interface RetentionRiskAnalysis {
  employeeId: string;
  name: string;
  retentionRisk: 'low' | 'medium' | 'high' | 'critical';
  riskScore: number; // 0-100
  riskFactors: string[];
  retentionProbability: number; // 0-100
  interventionStrategies: string[];
  timeline: string;
  costOfReplacement: number;
}

export interface SkillsGapAnalysis {
  employeeId: string;
  name: string;
  currentSkills: Record<string, number>; // skill -> proficiency (0-100)
  requiredSkills: Record<string, number>;
  skillGaps: Record<string, number>;
  prioritySkills: string[];
  trainingRecommendations: string[];
  estimatedTrainingTime: number; // hours
  costBenefitAnalysis: {
    trainingCost: number;
    expectedBenefit: number;
    roi: number;
  };
}

export interface ConflictPrediction {
  teamId: string;
  teamName: string;
  conflictProbability: number; // 0-100
  potentialConflicts: Array<{
    type: 'personality' | 'workload' | 'communication' | 'goals';
    severity: 'low' | 'medium' | 'high';
    description: string;
    involvedEmployees: string[];
  }>;
  preventionStrategies: string[];
  earlyWarningSigns: string[];
  resolutionRecommendations: string[];
}

export interface LearningPathRecommendation {
  employeeId: string;
  name: string;
  currentSkills: string[];
  careerGoals: string[];
  recommendedCourses: Array<{
    title: string;
    type: 'online' | 'workshop' | 'certification' | 'mentorship';
    duration: string;
    priority: 'high' | 'medium' | 'low';
    expectedOutcome: string;
  }>;
  learningPath: string[];
  timeline: number; // months
  estimatedCost: number;
  expectedROI: number;
}

// AI Salary Optimization Assistant
export async function analyzeSalaryOptimization(employeeId: string): Promise<SalaryOptimization> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Fetch salary data
    const salaryDoc = await getDoc(doc(db, "salary", employeeId));
    const salaryData = salaryDoc.exists() ? salaryDoc.data() : {};

    // Fetch attendance data for last 3 months
    const now = new Date();
    const months = [];
    for (let i = 0; i < 3; i++) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`);
    }

    let totalPresent = 0, totalAbsent = 0, totalDays = 0;
    for (const month of months) {
      const summaryDoc = await getDoc(doc(db, "attendanceSummary", `${employeeId}_${month}`));
      if (summaryDoc.exists()) {
        const data = summaryDoc.data();
        totalPresent += data.presentDays || 0;
        totalAbsent += data.absentDays || 0;
        totalDays += data.totalWorkingDays || 0;
      }
    }

    // Calculate performance score based on attendance
    const hasAttendanceData = totalDays > 0;
    const attendanceRate = hasAttendanceData ? totalPresent / totalDays : 0;
    const performanceScore = hasAttendanceData ? Math.round(attendanceRate * 100) : 0;

    // Deterministic market average from peer salary records in Firestore (fallback to currentSalary)
    const currentSalary = salaryData.lpa || 0;
    let marketAverage = currentSalary;
    try {
      const allSalariesSnap = await getDocs(collection(db, "salary"));
      const peerSalaries: number[] = [];
      allSalariesSnap.forEach((d) => {
        const val = d.data()?.lpa;
        if (typeof val === "number" && val > 0) peerSalaries.push(val);
      });
      if (peerSalaries.length > 0) {
        marketAverage = peerSalaries.reduce((sum, v) => sum + v, 0) / peerSalaries.length;
      }
    } catch {
      marketAverage = currentSalary;
    }

    // AI logic for salary recommendation (never penalize missing attendance data)
    let recommendation: 'increase' | 'decrease' | 'maintain' = 'maintain';
    let suggestedAmount = currentSalary;
    let reasoning = "Compensation is aligned with current attendance and market benchmark";
    const factors: string[] = [];

    if (!hasAttendanceData) {
      recommendation = 'maintain';
      suggestedAmount = currentSalary;
      reasoning = "Insufficient attendance data for the last 3 months — maintaining current salary";
      factors.push("Missing attendance data");
    } else if (performanceScore >= 90) {
      recommendation = 'increase';
      suggestedAmount = currentSalary * 1.1; // 10% increase
      reasoning = "Excellent attendance and performance";
      factors.push("High attendance rate", "Consistent performance");
    } else if (performanceScore >= 80) {
      recommendation = 'increase';
      suggestedAmount = currentSalary * 1.05; // 5% increase
      reasoning = "Good attendance and performance";
      factors.push("Good attendance rate", "Reliable performance");
    } else if (performanceScore < 70) {
      recommendation = 'decrease';
      suggestedAmount = currentSalary * 0.95; // 5% decrease
      reasoning = "Below average attendance";
      factors.push("Low attendance rate", "Performance concerns");
    }

    if (hasAttendanceData && currentSalary > 0 && currentSalary < marketAverage * 0.8) {
      factors.push("Below market average");
      if (recommendation === 'maintain') {
        recommendation = 'increase';
        suggestedAmount = currentSalary * 1.08;
        reasoning = "Salary below market average";
      }
    }

    return {
      employeeId,
      name: employee.name,
      currentSalary,
      marketAverage: Math.round(marketAverage),
      performanceScore,
      recommendation,
      suggestedAmount: Math.round(suggestedAmount),
      reasoning,
      factors
    };
  } catch (error) {
    console.error("Error in salary optimization analysis:", error);
    throw error;
  }
}

// AI Attendance Pattern Analyzer
export async function analyzeAttendancePatterns(employeeId: string): Promise<AttendancePattern> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Fetch attendance data for last 6 months
    const now = new Date();
    const months = [];
    for (let i = 0; i < 6; i++) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`);
    }

    let totalDays = 0, totalPresent = 0, totalAbsent = 0;
    const monthlyAttendance: number[] = [];

    for (const month of months) {
      const summaryDoc = await getDoc(doc(db, "attendanceSummary", `${employeeId}_${month}`));
      if (summaryDoc.exists()) {
        const data = summaryDoc.data();
        const present = data.presentDays || 0;
        const absent = data.absentDays || 0;
        const total = data.totalWorkingDays || 0;
        
        totalPresent += present;
        totalAbsent += absent;
        totalDays += total;
        
        if (total > 0) {
          monthlyAttendance.push(present / total);
        }
      }
    }

    // Calculate consistency score
    const averageAttendance = totalDays > 0 ? totalPresent / totalDays : 0;
    let consistency = 100;
    
    if (monthlyAttendance.length > 1) {
      const variance = monthlyAttendance.reduce((sum, val) => sum + Math.pow(val - averageAttendance, 2), 0) / monthlyAttendance.length;
      consistency = Math.max(0, 100 - (variance * 100));
    }

    // Determine trend
    let trend: 'improving' | 'declining' | 'stable' = 'stable';
    if (monthlyAttendance.length >= 2) {
      const recent = monthlyAttendance.slice(0, 2).reduce((a, b) => a + b, 0) / 2;
      const older = monthlyAttendance.slice(-2).reduce((a, b) => a + b, 0) / 2;
      if (recent > older + 0.1) trend = 'improving';
      else if (recent < older - 0.1) trend = 'declining';
    }

    // Determine risk level
    let riskLevel: 'low' | 'medium' | 'high' = 'low';
    if (averageAttendance < 0.7 || consistency < 60) riskLevel = 'high';
    else if (averageAttendance < 0.8 || consistency < 80) riskLevel = 'medium';

    return {
      employeeId,
      name: employee.name,
      totalDays,
      presentDays: totalPresent,
      absentDays: totalAbsent,
      lateDays: 0, // Would need more detailed attendance data
      earlyLeaves: 0, // Would need more detailed attendance data
      averageWorkHours: 8, // Default assumption
      consistency: Math.round(consistency),
      trend,
      riskLevel
    };
  } catch (error) {
    console.error("Error in attendance pattern analysis:", error);
    throw error;
  }
}

// AI Performance Predictor
export async function predictPerformance(employeeId: string): Promise<PerformancePrediction> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Analyze attendance patterns
    const attendancePattern = await analyzeAttendancePatterns(employeeId);
    
    // Fetch leave data
    const leaveQuery = query(
      collection(db, "leaveManage"),
      where("userId", "==", employeeId),
      orderBy("date", "desc"),
      limit(12)
    );
    const leaveDocs = await getDocs(leaveQuery);
    
    let leaveCount = 0, approvedLeaves = 0;
    leaveDocs.forEach(doc => {
      const data = doc.data();
      leaveCount++;
      if (data.status === 'accepted') approvedLeaves++;
    });

    // Calculate current performance score
    const attendanceScore = attendancePattern.consistency;
    const leaveScore = leaveCount > 0 ? (approvedLeaves / leaveCount) * 100 : 100;
    const currentPerformance = Math.round((attendanceScore * 0.7) + (leaveScore * 0.3));

    // Predict future performance using simple trend analysis
    let predictedPerformance = currentPerformance;
    let confidence = 70; // Base confidence

    if (attendancePattern.trend === 'improving') {
      predictedPerformance = Math.min(100, currentPerformance + 5);
      confidence += 10;
    } else if (attendancePattern.trend === 'declining') {
      predictedPerformance = Math.max(0, currentPerformance - 5);
      confidence -= 10;
    }

    // Generate factors and recommendations
    const factors: string[] = [];
    const recommendations: string[] = [];
    const riskFactors: string[] = [];

    if (attendancePattern.consistency < 80) {
      factors.push("Inconsistent attendance pattern");
      recommendations.push("Implement attendance improvement plan");
      riskFactors.push("Low attendance consistency");
    }

    if (attendancePattern.riskLevel === 'high') {
      factors.push("High attendance risk");
      recommendations.push("Schedule performance review meeting");
      riskFactors.push("High absenteeism risk");
    }

    if (leaveCount > 6) {
      factors.push("High leave frequency");
      recommendations.push("Review leave patterns and policies");
    }

    if (attendancePattern.trend === 'improving') {
      factors.push("Positive attendance trend");
      recommendations.push("Recognize and reward improvement");
    }

    return {
      employeeId,
      name: employee.name,
      currentPerformance,
      predictedPerformance,
      confidence: Math.max(0, Math.min(100, confidence)),
      factors,
      recommendations,
      riskFactors
    };
  } catch (error) {
    console.error("Error in performance prediction:", error);
    throw error;
  }
}

// AI Workload Balancer
export async function analyzeWorkloadBalance(department?: string): Promise<WorkloadAnalysis> {
  try {
    // Fetch all employees or department employees
    let employeesQuery = collection(db, "employees");
    if (department) {
      employeesQuery = query(employeesQuery, where("department", "==", department));
    }
    const employeesDocs = await getDocs(employeesQuery);
    
    const employees = employeesDocs.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Analyze attendance patterns for each employee
    const workloadData = await Promise.all(
      employees.map(async (emp) => {
        try {
          const pattern = await analyzeAttendancePatterns(emp.id);
          return {
            id: emp.id,
            name: emp.name,
            department: emp.department,
            workload: pattern.consistency, // Use consistency as workload indicator
            attendance: pattern.presentDays / pattern.totalDays
          };
        } catch (error) {
          return {
            id: emp.id,
            name: emp.name,
            department: emp.department,
            workload: 50, // Default value
            attendance: 0.8
          };
        }
      })
    );

    // Calculate department averages
    const totalEmployees = workloadData.length;
    const averageWorkload =
      totalEmployees > 0
        ? Math.round(workloadData.reduce((sum, emp) => sum + emp.workload, 0) / totalEmployees)
        : 0;

    // Identify overloaded and underutilized employees
    const overloadedEmployees = workloadData
      .filter(emp => emp.workload > averageWorkload * 1.2)
      .map(emp => emp.name);

    const underutilizedEmployees = workloadData
      .filter(emp => emp.workload < averageWorkload * 0.8)
      .map(emp => emp.name);

    // Generate recommendations
    const recommendations: string[] = [];
    if (overloadedEmployees.length > 0) {
      recommendations.push(`Consider redistributing workload from ${overloadedEmployees.join(', ')}`);
    }
    if (underutilizedEmployees.length > 0) {
      recommendations.push(`Assign additional responsibilities to ${underutilizedEmployees.join(', ')}`);
    }
    if (overloadedEmployees.length === 0 && underutilizedEmployees.length === 0) {
      recommendations.push("Workload is well balanced across the team");
    }

    // Calculate optimal distribution
    const optimalDistribution: Record<string, number> = {};
    workloadData.forEach(emp => {
      const targetWorkload = averageWorkload;
      const currentWorkload = emp.workload;
      const adjustment = targetWorkload - currentWorkload;
      optimalDistribution[emp.name] = Math.round(adjustment);
    });

    return {
      department: department || 'All Departments',
      totalEmployees,
      averageWorkload: Math.round(averageWorkload),
      overloadedEmployees,
      underutilizedEmployees,
      recommendations,
      optimalDistribution
    };
  } catch (error) {
    console.error("Error in workload analysis:", error);
    throw error;
  }
}

// AI Employee Engagement Analyzer
export async function analyzeEmployeeEngagement(employeeId: string): Promise<EngagementMetrics> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Analyze attendance patterns
    const attendancePattern = await analyzeAttendancePatterns(employeeId);
    
    // Fetch leave data for engagement analysis
    const leaveQuery = query(
      collection(db, "leaveManage"),
      where("userId", "==", employeeId),
      orderBy("date", "desc"),
      limit(6)
    );
    const leaveDocs = await getDocs(leaveQuery);
    
    let leaveRequests = 0, approvedLeaves = 0;
    leaveDocs.forEach(doc => {
      const data = doc.data();
      leaveRequests++;
      if (data.status === 'accepted') approvedLeaves++;
    });

    // Calculate deterministic engagement scores from tasks & performance records
    const attendanceScore = attendancePattern.consistency;
    let projectParticipation = 0;
    try {
      const taskSnap = await getDocs(query(collection(db, "tasks"), where("assigned_to", "==", employeeId)));
      let totalTasks = 0;
      let completedOrActive = 0;
      taskSnap.forEach((d) => {
        totalTasks++;
        const st = String(d.data()?.status || "").toLowerCase();
        if (st === "completed" || st === "in_progress" || st === "in progress") completedOrActive++;
      });
      projectParticipation = totalTasks > 0 ? Math.round((completedOrActive / totalTasks) * 100) : attendanceScore;
    } catch {
      projectParticipation = attendanceScore;
    }

    let feedbackScore = attendanceScore;
    try {
      const perfSnap = await getDocs(query(collection(db, "performanceReviews"), where("employeeId", "==", employeeId)));
      const ratings: number[] = [];
      perfSnap.forEach((d) => {
        const rating = Number(d.data()?.rating || d.data()?.score || 0);
        if (rating > 0) ratings.push(rating <= 5 ? rating * 20 : rating);
      });
      if (ratings.length > 0) {
        feedbackScore = Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length);
      } else if (leaveRequests > 0) {
        feedbackScore = Math.round(Math.min(100, attendanceScore * 0.8 + (approvedLeaves / leaveRequests) * 20));
      }
    } catch {
      feedbackScore = attendanceScore;
    }
    
    const overallEngagement = Math.round(
      (attendanceScore * 0.4) + 
      (projectParticipation * 0.3) + 
      (feedbackScore * 0.3)
    );

    // Generate recommendations
    const recommendations: string[] = [];
    let riskLevel: 'low' | 'medium' | 'high' = 'low';

    if (attendanceScore < 70) {
      recommendations.push("Address attendance concerns through one-on-one meetings");
      riskLevel = 'medium';
    }

    if (projectParticipation < 70) {
      recommendations.push("Encourage participation in team projects and initiatives");
    }

    if (feedbackScore < 70) {
      recommendations.push("Improve feedback mechanisms and communication channels");
    }

    if (overallEngagement < 60) {
      recommendations.push("Schedule engagement review and create improvement plan");
      riskLevel = 'high';
    }

    if (overallEngagement > 85) {
      recommendations.push("Recognize high engagement and consider advancement opportunities");
    }

    return {
      employeeId,
      name: employee.name,
      attendanceScore,
      projectParticipation: Math.round(projectParticipation),
      feedbackScore: Math.round(feedbackScore),
      overallEngagement,
      recommendations,
      riskLevel
    };
  } catch (error) {
    console.error("Error in engagement analysis:", error);
    throw error;
  }
}

// AI Smart Scheduling Assistant
export async function generateSmartSchedule(department: string, date: string): Promise<{
  recommendedShifts: Record<string, string>;
  coverageAnalysis: Record<string, number>;
  recommendations: string[];
}> {
  try {
    // Fetch department employees
    const employeesQuery = query(
      collection(db, "employees"),
      where("department", "==", department)
    );
    const employeesDocs = await getDocs(employeesQuery);
    const employees = employeesDocs.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Analyze each employee's recent performance
    const employeeScores = await Promise.all(
      employees.map(async (emp) => {
        try {
          const engagement = await analyzeEmployeeEngagement(emp.id);
          const performance = await predictPerformance(emp.id);
          return {
            id: emp.id,
            name: emp.name,
            score: (engagement.overallEngagement + performance.currentPerformance) / 2
          };
        } catch (error) {
          return {
            id: emp.id,
            name: emp.name,
            score: 70 // Default score
          };
        }
      })
    );

    // Sort by performance score
    employeeScores.sort((a, b) => b.score - a.score);

    // Generate shift recommendations
    const recommendedShifts: Record<string, string> = {};
    const coverageAnalysis: Record<string, number> = {
      'Morning': 0,
      'Afternoon': 0,
      'Evening': 0
    };

    employeeScores.forEach((emp, index) => {
      let shift = 'Morning';
      if (index % 3 === 1) shift = 'Afternoon';
      else if (index % 3 === 2) shift = 'Evening';
      
      recommendedShifts[emp.name] = shift;
      coverageAnalysis[shift]++;
    });

    // Generate recommendations
    const recommendations: string[] = [];
    
    Object.entries(coverageAnalysis).forEach(([shift, count]) => {
      if (count === 0) {
        recommendations.push(`No coverage for ${shift} shift - consider reassignment`);
      } else if (count === 1) {
        recommendations.push(`Minimal coverage for ${shift} shift - consider backup`);
      }
    });

    if (employeeScores.length < 3) {
      recommendations.push("Consider cross-training employees for better shift coverage");
    }

    return {
      recommendedShifts,
      coverageAnalysis,
      recommendations
    };
  } catch (error) {
    console.error("Error in smart scheduling:", error);
    throw error;
  }
} 

// New AI Functions

// AI Sentiment Analysis
export async function analyzeEmployeeSentiment(employeeId: string): Promise<SentimentAnalysis> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Analyze attendance patterns for sentiment indicators
    const attendancePattern = await analyzeAttendancePatterns(employeeId);
    
    // Fetch leave data for sentiment analysis
    const leaveQuery = query(
      collection(db, "leaveManage"),
      where("userId", "==", employeeId),
      orderBy("date", "desc"),
      limit(12)
    );
    const leaveDocs = await getDocs(leaveQuery);
    
    let leaveFrequency = 0, approvedLeaves = 0;
    leaveDocs.forEach(doc => {
      const data = doc.data();
      leaveFrequency++;
      if (data.status === 'accepted') approvedLeaves++;
    });

    // Calculate sentiment score based on multiple factors
    const attendanceSentiment = attendancePattern.consistency - 50; // -50 to 50
    const leaveSentiment = leaveFrequency > 0 ? (approvedLeaves / leaveFrequency - 0.5) * 100 : 0; // -50 to 50
    const overallSentimentScore = Math.max(-100, Math.min(100, attendanceSentiment + leaveSentiment));

    // Determine sentiment category
    let overallSentiment: 'positive' | 'neutral' | 'negative';
    if (overallSentimentScore > 20) overallSentiment = 'positive';
    else if (overallSentimentScore < -20) overallSentiment = 'negative';
    else overallSentiment = 'neutral';

    // Generate key topics and recommendations
    const keyTopics: string[] = [];
    const recommendations: string[] = [];
    const riskFactors: string[] = [];

    if (attendancePattern.consistency < 70) {
      keyTopics.push("Attendance concerns");
      riskFactors.push("Low attendance consistency");
      recommendations.push("Address attendance issues through one-on-one meetings");
    }

    if (leaveFrequency > 6) {
      keyTopics.push("High leave frequency");
      riskFactors.push("Frequent absences");
      recommendations.push("Review work-life balance and support needs");
    }

    if (overallSentiment === 'negative') {
      keyTopics.push("Employee dissatisfaction");
      recommendations.push("Schedule engagement review and create improvement plan");
    }

    if (overallSentiment === 'positive') {
      keyTopics.push("High employee satisfaction");
      recommendations.push("Recognize positive contributions and consider advancement");
    }

    // Determine sentiment trend
    let sentimentTrend: 'improving' | 'declining' | 'stable' = 'stable';
    if (attendancePattern.trend === 'improving') sentimentTrend = 'improving';
    else if (attendancePattern.trend === 'declining') sentimentTrend = 'declining';

    return {
      employeeId,
      name: employee.name,
      overallSentiment,
      sentimentScore: Math.round(overallSentimentScore),
      keyTopics,
      sentimentTrend,
      recommendations,
      riskFactors
    };
  } catch (error) {
    console.error("Error in sentiment analysis:", error);
    throw error;
  }
}

// AI Career Path Prediction
export async function predictCareerPath(employeeId: string): Promise<CareerPathPrediction> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Analyze performance and engagement
    const performance = await predictPerformance(employeeId);
    const engagement = await analyzeEmployeeEngagement(employeeId);
    const attendancePattern = await analyzeAttendancePatterns(employeeId);

    // Define career progression paths
    const careerPaths = {
      'Software Developer': ['Senior Developer', 'Tech Lead', 'Engineering Manager'],
      'HR Executive': ['HR Manager', 'HR Director', 'VP HR'],
      'Sales Executive': ['Sales Manager', 'Sales Director', 'VP Sales'],
      'Marketing Executive': ['Marketing Manager', 'Marketing Director', 'VP Marketing'],
      'Finance Executive': ['Finance Manager', 'Finance Director', 'CFO'],
      'Admin': ['Senior Admin', 'Office Manager', 'Operations Manager']
    };

    const currentRole = employee.department || 'Employee';
    const possibleNextRoles = careerPaths[currentRole] || ['Senior ' + currentRole, currentRole + ' Manager'];

    // Calculate readiness score
    const readinessScore = Math.round(
      (performance.currentPerformance * 0.4) +
      (engagement.overallEngagement * 0.3) +
      (attendancePattern.consistency * 0.3)
    );

    // Predict next role and timeline
    let predictedNextRole = possibleNextRoles[0];
    let timeToPromotion = 24; // default 24 months
    let confidence = 70;

    if (readinessScore >= 85) {
      predictedNextRole = possibleNextRoles[0];
      timeToPromotion = 6;
      confidence = 90;
    } else if (readinessScore >= 70) {
      predictedNextRole = possibleNextRoles[0];
      timeToPromotion = 12;
      confidence = 80;
    } else if (readinessScore >= 50) {
      predictedNextRole = possibleNextRoles[0];
      timeToPromotion = 18;
      confidence = 70;
    } else {
      timeToPromotion = 36;
      confidence = 50;
    }

    // Identify required skills and gaps
    const requiredSkills = ['Leadership', 'Communication', 'Problem Solving', 'Technical Skills'];
    const skillGaps = readinessScore < 70 ? ['Advanced Leadership', 'Strategic Thinking'] : [];
    const developmentPlan = [
      'Complete leadership training program',
      'Take on project management responsibilities',
      'Mentor junior team members',
      'Attend industry conferences and workshops'
    ];

    return {
      employeeId,
      name: employee.name,
      currentRole,
      predictedNextRole,
      timeToPromotion,
      confidence,
      requiredSkills,
      skillGaps,
      developmentPlan,
      readinessScore
    };
  } catch (error) {
    console.error("Error in career path prediction:", error);
    throw error;
  }
}

// AI Team Compatibility Analysis
export async function analyzeTeamCompatibility(department: string): Promise<TeamCompatibilityAnalysis> {
  try {
    // Fetch department employees
    const employeesQuery = query(
      collection(db, "employees"),
      where("department", "==", department)
    );
    const employeesDocs = await getDocs(employeesQuery);
    const employees = employeesDocs.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (employees.length === 0) {
      return {
        teamId: department.toLowerCase(),
        teamName: `${department} Team`,
        compatibilityScore: 0,
        teamDynamics: {
          collaboration: 0,
          communication: 0,
          conflictResolution: 0,
          productivity: 0,
        },
        strengths: [],
        weaknesses: ['No employees found in this department yet.'],
        recommendations: ['Add employees in Manage Employees to analyze team compatibility.'],
        optimalTeamSize: 0,
      };
    }

    // Analyze individual performance and engagement
    const employeeAnalyses = await Promise.all(
      employees.map(async (emp) => {
        try {
          const performance = await predictPerformance(emp.id);
          const engagement = await analyzeEmployeeEngagement(emp.id);
          return {
            id: emp.id,
            name: emp.name,
            performance: performance.currentPerformance,
            engagement: engagement.overallEngagement
          };
        } catch (error) {
          return {
            id: emp.id,
            name: emp.name,
            performance: 70,
            engagement: 70
          };
        }
      })
    );

    // Calculate team dynamics
    const avgPerformance = employeeAnalyses.reduce((sum, emp) => sum + emp.performance, 0) / employeeAnalyses.length;
    const avgEngagement = employeeAnalyses.reduce((sum, emp) => sum + emp.engagement, 0) / employeeAnalyses.length;
    
    const collaboration = Math.min(100, avgPerformance + avgEngagement - 50);
    const communication = Math.min(100, avgEngagement * 1.2);
    const conflictResolution = Math.min(100, avgPerformance * 1.1);
    const productivity = Math.min(100, avgPerformance * 1.3);

    // Calculate overall compatibility score
    const compatibilityScore = Math.round(
      (collaboration * 0.3) + (communication * 0.25) + (conflictResolution * 0.25) + (productivity * 0.2)
    );

    // Identify strengths and weaknesses
    const strengths: string[] = [];
    const weaknesses: string[] = [];

    if (collaboration > 80) strengths.push("Strong team collaboration");
    else if (collaboration < 60) weaknesses.push("Limited team collaboration");

    if (communication > 80) strengths.push("Excellent communication");
    else if (communication < 60) weaknesses.push("Communication gaps");

    if (productivity > 80) strengths.push("High productivity levels");
    else if (productivity < 60) weaknesses.push("Productivity concerns");

    // Generate recommendations
    const recommendations: string[] = [];
    if (collaboration < 70) recommendations.push("Implement team-building activities");
    if (communication < 70) recommendations.push("Establish regular team meetings and feedback channels");
    if (productivity < 70) recommendations.push("Optimize workflow and provide additional resources");

    // Determine optimal team size
    const optimalTeamSize = Math.max(3, Math.min(8, Math.round(employees.length * 1.2)));

    return {
      teamId: department,
      teamName: department,
      compatibilityScore,
      teamDynamics: {
        collaboration,
        communication,
        conflictResolution,
        productivity
      },
      strengths,
      weaknesses,
      recommendations,
      optimalTeamSize
    };
  } catch (error) {
    console.error("Error in team compatibility analysis:", error);
    throw error;
  }
}

// AI Productivity Optimization
export async function optimizeProductivity(employeeId: string): Promise<ProductivityOptimization> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Analyze performance and engagement
    const performance = await predictPerformance(employeeId);
    const engagement = await analyzeEmployeeEngagement(employeeId);
    const attendancePattern = await analyzeAttendancePatterns(employeeId);

    // Calculate productivity factors
    const timeManagement = Math.min(100, attendancePattern.consistency * 1.2);
    const focus = Math.min(100, performance.currentPerformance * 0.9);
    const collaboration = Math.min(100, engagement.projectParticipation * 1.1);
    const skills = Math.min(100, performance.currentPerformance * 1.1);

    // Calculate current and optimal productivity
    const currentProductivity = Math.round(
      (timeManagement * 0.3) + (focus * 0.3) + (collaboration * 0.2) + (skills * 0.2)
    );

    const optimalProductivity = Math.min(100, currentProductivity * 1.3);

    // Identify bottlenecks
    const bottlenecks: string[] = [];
    if (timeManagement < 70) bottlenecks.push("Poor time management");
    if (focus < 70) bottlenecks.push("Low focus and concentration");
    if (collaboration < 70) bottlenecks.push("Limited collaboration");
    if (skills < 70) bottlenecks.push("Skill gaps");

    // Generate optimization strategies
    const optimizationStrategies: string[] = [];
    if (timeManagement < 70) {
      optimizationStrategies.push("Implement time management training");
      optimizationStrategies.push("Use productivity tools and techniques");
    }
    if (focus < 70) {
      optimizationStrategies.push("Create distraction-free work environment");
      optimizationStrategies.push("Implement focus techniques like Pomodoro");
    }
    if (collaboration < 70) {
      optimizationStrategies.push("Encourage team collaboration activities");
      optimizationStrategies.push("Improve communication channels");
    }
    if (skills < 70) {
      optimizationStrategies.push("Provide skill development training");
      optimizationStrategies.push("Assign challenging projects for growth");
    }

    const expectedImprovement = Math.round(optimalProductivity - currentProductivity);

    return {
      employeeId,
      name: employee.name,
      currentProductivity,
      optimalProductivity,
      productivityFactors: {
        timeManagement: Math.round(timeManagement),
        focus: Math.round(focus),
        collaboration: Math.round(collaboration),
        skills: Math.round(skills)
      },
      bottlenecks,
      optimizationStrategies,
      expectedImprovement
    };
  } catch (error) {
    console.error("Error in productivity optimization:", error);
    throw error;
  }
}

// AI Retention Risk Analysis
export async function analyzeRetentionRisk(employeeId: string): Promise<RetentionRiskAnalysis> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Analyze multiple factors
    const performance = await predictPerformance(employeeId);
    const engagement = await analyzeEmployeeEngagement(employeeId);
    const attendancePattern = await analyzeAttendancePatterns(employeeId);
    const sentiment = await analyzeEmployeeSentiment(employeeId);

    // Calculate retention risk score
    const performanceRisk = 100 - performance.currentPerformance;
    const engagementRisk = 100 - engagement.overallEngagement;
    const attendanceRisk = 100 - attendancePattern.consistency;
    const sentimentRisk = sentiment.sentimentScore < 0 ? Math.abs(sentiment.sentimentScore) : 0;

    const riskScore = Math.round(
      (performanceRisk * 0.3) + (engagementRisk * 0.3) + (attendanceRisk * 0.2) + (sentimentRisk * 0.2)
    );

    // Determine risk level
    let retentionRisk: 'low' | 'medium' | 'high' | 'critical';
    if (riskScore < 30) retentionRisk = 'low';
    else if (riskScore < 50) retentionRisk = 'medium';
    else if (riskScore < 70) retentionRisk = 'high';
    else retentionRisk = 'critical';

    // Calculate retention probability
    const retentionProbability = Math.max(0, 100 - riskScore);

    // Identify risk factors
    const riskFactors: string[] = [];
    if (performance.currentPerformance < 70) riskFactors.push("Low performance");
    if (engagement.overallEngagement < 70) riskFactors.push("Low engagement");
    if (attendancePattern.consistency < 70) riskFactors.push("Poor attendance");
    if (sentiment.sentimentScore < 0) riskFactors.push("Negative sentiment");

    // Generate intervention strategies
    const interventionStrategies: string[] = [];
    if (retentionRisk === 'critical') {
      interventionStrategies.push("Immediate one-on-one meeting with HR");
      interventionStrategies.push("Performance improvement plan");
      interventionStrategies.push("Consider role reassignment");
    } else if (retentionRisk === 'high') {
      interventionStrategies.push("Regular check-ins with manager");
      interventionStrategies.push("Engagement improvement initiatives");
      interventionStrategies.push("Career development discussions");
    } else if (retentionRisk === 'medium') {
      interventionStrategies.push("Mentoring and coaching");
      interventionStrategies.push("Skill development opportunities");
    } else {
      interventionStrategies.push("Regular feedback and recognition");
      interventionStrategies.push("Career advancement planning");
    }

    // Estimate timeline and cost
    const timeline = retentionRisk === 'critical' ? 'Immediate' : 
                    retentionRisk === 'high' ? '1-3 months' : 
                    retentionRisk === 'medium' ? '3-6 months' : 'Ongoing';

    const salarySnap = await getDoc(doc(db, "salary", employeeId));
    const annualSalary = salarySnap.exists() ? Number(salarySnap.data()?.lpa || 0) : 0;
    const costOfReplacement = annualSalary > 0 ? Math.round(annualSalary * 0.25) : 50000;

    return {
      employeeId,
      name: employee.name,
      retentionRisk,
      riskScore,
      riskFactors,
      retentionProbability,
      interventionStrategies,
      timeline,
      costOfReplacement: Math.round(costOfReplacement)
    };
  } catch (error) {
    console.error("Error in retention risk analysis:", error);
    throw error;
  }
}

// AI Skills Gap Analysis
export async function analyzeSkillsGap(employeeId: string): Promise<SkillsGapAnalysis> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Analyze performance and engagement
    const performance = await predictPerformance(employeeId);
    const engagement = await analyzeEmployeeEngagement(employeeId);
    const attendancePattern = await analyzeAttendancePatterns(employeeId);

    // Define current skills based on performance metrics
    const currentSkills: Record<string, number> = {
      'Technical Skills': Math.round(performance.currentPerformance * 0.8),
      'Communication': Math.round(engagement.feedbackScore * 0.9),
      'Teamwork': Math.round(engagement.projectParticipation * 0.8),
      'Time Management': Math.round(attendancePattern.consistency * 0.7),
      'Problem Solving': Math.round(performance.currentPerformance * 0.9),
      'Leadership': Math.round(performance.currentPerformance * 0.6)
    };

    // Define required skills for next level
    const requiredSkills: Record<string, number> = {
      'Technical Skills': 85,
      'Communication': 80,
      'Teamwork': 85,
      'Time Management': 80,
      'Problem Solving': 90,
      'Leadership': 75
    };

    // Calculate skill gaps
    const skillGaps: Record<string, number> = {};
    Object.keys(requiredSkills).forEach(skill => {
      const gap = Math.max(0, requiredSkills[skill] - currentSkills[skill]);
      if (gap > 0) skillGaps[skill] = gap;
    });

    // Prioritize skills for development
    const prioritySkills = Object.entries(skillGaps)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([skill]) => skill);

    // Generate training recommendations
    const trainingRecommendations: string[] = [];
    prioritySkills.forEach(skill => {
      if (skill === 'Technical Skills') {
        trainingRecommendations.push("Enroll in advanced technical training programs");
      } else if (skill === 'Communication') {
        trainingRecommendations.push("Attend communication and presentation workshops");
      } else if (skill === 'Leadership') {
        trainingRecommendations.push("Participate in leadership development program");
      } else if (skill === 'Time Management') {
        trainingRecommendations.push("Complete time management and productivity courses");
      }
    });

    // Calculate training metrics
    const estimatedTrainingTime = prioritySkills.length * 20; // 20 hours per skill
    const trainingCost = estimatedTrainingTime * 50; // $50 per hour
    const expectedBenefit = Object.values(skillGaps).reduce((sum, gap) => sum + gap, 0) * 1000; // $1000 per skill point
    const roi = trainingCost > 0 ? ((expectedBenefit - trainingCost) / trainingCost) * 100 : 0;

    return {
      employeeId,
      name: employee.name,
      currentSkills,
      requiredSkills,
      skillGaps,
      prioritySkills,
      trainingRecommendations,
      estimatedTrainingTime,
      costBenefitAnalysis: {
        trainingCost: Math.round(trainingCost),
        expectedBenefit: Math.round(expectedBenefit),
        roi: Math.round(roi)
      }
    };
  } catch (error) {
    console.error("Error in skills gap analysis:", error);
    throw error;
  }
}

// AI Conflict Prediction
export async function predictTeamConflicts(department: string): Promise<ConflictPrediction> {
  try {
    // Fetch department employees
    const employeesQuery = query(
      collection(db, "employees"),
      where("department", "==", department)
    );
    const employeesDocs = await getDocs(employeesQuery);
    const employees = employeesDocs.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (employees.length === 0) {
      return {
        teamId: department.toLowerCase(),
        teamName: `${department} Team`,
        conflictProbability: 0,
        potentialConflicts: [],
        riskFactors: ['There are no employees in this department yet.'],
        preventiveActions: ['Add employees in Manage Employees to run conflict prediction.'],
        resolutionStrategies: [],
      };
    }

    // Analyze individual characteristics
    const employeeAnalyses = await Promise.all(
      employees.map(async (emp) => {
        try {
          const performance = await predictPerformance(emp.id);
          const engagement = await analyzeEmployeeEngagement(emp.id);
          const sentiment = await analyzeEmployeeSentiment(emp.id);
          return {
            id: emp.id,
            name: emp.name,
            performance: performance.currentPerformance,
            engagement: engagement.overallEngagement,
            sentiment: sentiment.sentimentScore
          };
        } catch (error) {
          return {
            id: emp.id,
            name: emp.name,
            performance: 70,
            engagement: 70,
            sentiment: 0
          };
        }
      })
    );

    // Calculate conflict probability based on team dynamics
    const avgPerformance = employeeAnalyses.reduce((sum, emp) => sum + emp.performance, 0) / employeeAnalyses.length;
    const avgEngagement = employeeAnalyses.reduce((sum, emp) => sum + emp.engagement, 0) / employeeAnalyses.length;
    const avgSentiment = employeeAnalyses.reduce((sum, emp) => sum + emp.sentiment, 0) / employeeAnalyses.length;

    // Higher variance in performance and engagement indicates potential conflicts
    const performanceVariance = employeeAnalyses.reduce((sum, emp) => sum + Math.pow(emp.performance - avgPerformance, 2), 0) / employeeAnalyses.length;
    const engagementVariance = employeeAnalyses.reduce((sum, emp) => sum + Math.pow(emp.engagement - avgEngagement, 2), 0) / employeeAnalyses.length;

    const conflictProbability = Math.min(100, Math.round(
      (performanceVariance * 0.3) + (engagementVariance * 0.3) + (Math.max(0, -avgSentiment) * 0.4)
    ));

    // Identify potential conflicts
    const potentialConflicts: Array<{
      type: 'personality' | 'workload' | 'communication' | 'goals';
      severity: 'low' | 'medium' | 'high';
      description: string;
      involvedEmployees: string[];
    }> = [];

    // Check for workload conflicts
    const lowPerformers = employeeAnalyses.filter(emp => emp.performance < 60);
    const highPerformers = employeeAnalyses.filter(emp => emp.performance > 80);
    
    if (lowPerformers.length > 0 && highPerformers.length > 0) {
      potentialConflicts.push({
        type: 'workload',
        severity: 'medium',
        description: 'Performance disparity may lead to workload distribution conflicts',
        involvedEmployees: [...lowPerformers.map(emp => emp.name), ...highPerformers.map(emp => emp.name)]
      });
    }

    // Check for communication conflicts
    const lowEngagement = employeeAnalyses.filter(emp => emp.engagement < 60);
    if (lowEngagement.length > 1) {
      potentialConflicts.push({
        type: 'communication',
        severity: 'high',
        description: 'Multiple team members with low engagement may indicate communication issues',
        involvedEmployees: lowEngagement.map(emp => emp.name)
      });
    }

    // Check for personality conflicts
    const negativeSentiment = employeeAnalyses.filter(emp => emp.sentiment < -20);
    if (negativeSentiment.length > 0) {
      potentialConflicts.push({
        type: 'personality',
        severity: 'medium',
        description: 'Negative sentiment detected among team members',
        involvedEmployees: negativeSentiment.map(emp => emp.name)
      });
    }

    // Generate prevention and resolution strategies
    const preventionStrategies: string[] = [
      'Implement regular team-building activities',
      'Establish clear communication protocols',
      'Provide conflict resolution training',
      'Create open feedback channels'
    ];

    const earlyWarningSigns: string[] = [
      'Decreased team collaboration',
      'Increased absenteeism',
      'Declining performance metrics',
      'Negative feedback in surveys'
    ];

    const resolutionRecommendations: string[] = [
      'Schedule team mediation sessions',
      'Reassign conflicting team members',
      'Implement team restructuring',
      'Provide individual coaching'
    ];

    return {
      teamId: department,
      teamName: department,
      conflictProbability,
      potentialConflicts,
      preventionStrategies,
      earlyWarningSigns,
      resolutionRecommendations
    };
  } catch (error) {
    console.error("Error in conflict prediction:", error);
    throw error;
  }
}

// AI Learning Path Recommendation
export async function recommendLearningPath(employeeId: string): Promise<LearningPathRecommendation> {
  try {
    // Fetch employee data
    const empDoc = await getDoc(doc(db, "employees", employeeId));
    if (!empDoc.exists()) {
      throw new Error("Employee not found");
    }
    const employee = empDoc.data();

    // Analyze current skills and performance
    const skillsGap = await analyzeSkillsGap(employeeId);
    const careerPath = await predictCareerPath(employeeId);
    const performance = await predictPerformance(employeeId);

    // Define current skills based on analysis
    const currentSkills = Object.keys(skillsGap.currentSkills);

    // Define career goals based on predicted path
    const careerGoals = [careerPath.predictedNextRole, 'Professional Development', 'Skill Enhancement'];

    // Generate recommended courses
    const recommendedCourses: Array<{
      title: string;
      type: 'online' | 'workshop' | 'certification' | 'mentorship';
      duration: string;
      priority: 'high' | 'medium' | 'low';
      expectedOutcome: string;
    }> = [];

    // Add courses based on skill gaps
    skillsGap.prioritySkills.forEach((skill, index) => {
      const priority = index === 0 ? 'high' : index === 1 ? 'medium' : 'low';
      
      if (skill === 'Technical Skills') {
        recommendedCourses.push({
          title: 'Advanced Technical Training Program',
          type: 'certification',
          duration: '3 months',
          priority,
          expectedOutcome: 'Enhanced technical proficiency and certification'
        });
      } else if (skill === 'Leadership') {
        recommendedCourses.push({
          title: 'Leadership Development Workshop',
          type: 'workshop',
          duration: '2 weeks',
          priority,
          expectedOutcome: 'Improved leadership and management skills'
        });
      } else if (skill === 'Communication') {
        recommendedCourses.push({
          title: 'Effective Communication Course',
          type: 'online',
          duration: '1 month',
          priority,
          expectedOutcome: 'Enhanced communication and presentation skills'
        });
      }
    });

    // Add mentorship program
    if (performance.currentPerformance < 80) {
      recommendedCourses.push({
        title: 'Professional Mentorship Program',
        type: 'mentorship',
        duration: '6 months',
        priority: 'medium',
        expectedOutcome: 'Personalized guidance and career development'
      });
    }

    // Define learning path
    const learningPath = [
      'Assessment and Goal Setting',
      'Core Skill Development',
      'Advanced Training',
      'Practical Application',
      'Evaluation and Certification'
    ];

    // Calculate timeline and costs
    const timeline = Math.max(6, recommendedCourses.length * 2); // 2 months per course
    const estimatedCost = recommendedCourses.reduce((total, course) => {
      const baseCost = course.type === 'certification' ? 2000 : 
                      course.type === 'workshop' ? 500 : 
                      course.type === 'online' ? 200 : 1000;
      return total + baseCost;
    }, 0);

    const expectedROI = Math.round((performance.currentPerformance * 100) + (skillsGap.costBenefitAnalysis.roi * 0.5));

    return {
      employeeId,
      name: employee.name,
      currentSkills,
      careerGoals,
      recommendedCourses,
      learningPath,
      timeline,
      estimatedCost,
      expectedROI
    };
  } catch (error) {
    console.error("Error in learning path recommendation:", error);
    throw error;
  }
} 