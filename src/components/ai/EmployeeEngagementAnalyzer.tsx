import React, { useState, useEffect } from 'react';
import { analyzeEmployeeEngagement, EngagementMetrics } from '../../lib/aiUtils';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Users, TrendingUp, TrendingDown, Target, Brain, AlertTriangle, CheckCircle, BarChart3, Heart, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import AgenticInsightsPanel from './AgenticInsightsPanel';

interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
}

const EmployeeEngagementAnalyzer: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('');
  const [analysis, setAnalysis] = useState<EngagementMetrics | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    try {
      const snapshot = await getDocs(collection(db, 'employees'));
      const employeesList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Employee));
      setEmployees(employeesList);
    } catch (error) {
      console.error('Error fetching employees:', error);
      toast.error('Failed to fetch employees');
    }
  };

  const handleAnalyze = async () => {
    if (!selectedEmployee) {
      toast.error('Please select an employee');
      return;
    }

    setIsAnalyzing(true);
    try {
      const result = await analyzeEmployeeEngagement(selectedEmployee);
      setAnalysis(result);
      toast.success('Engagement analysis completed!');
    } catch (error) {
      console.error('Error analyzing engagement:', error);
      toast.error('Failed to analyze employee engagement');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getEngagementColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-amber-600';
    return 'text-red-600';
  };

  const getEngagementLabel = (score: number) => {
    if (score >= 90) return 'Highly Engaged';
    if (score >= 80) return 'Engaged';
    if (score >= 70) return 'Moderately Engaged';
    if (score >= 60) return 'Low Engagement';
    return 'Disengaged';
  };

  const getRiskLevelColor = (riskLevel: string) => {
    switch (riskLevel) {
      case 'high':
        return 'text-red-600 bg-red-50 dark:bg-red-900/20';
      case 'medium':
        return 'text-amber-600 bg-amber-50 dark:bg-amber-900/20';
      default:
        return 'text-green-600 bg-green-50 dark:bg-green-900/20';
    }
  };

  const filteredEmployees = selectedDepartment === 'all' 
    ? employees 
    : employees.filter(emp => emp.department === selectedDepartment);

  const departments = [...new Set(employees.map(emp => emp.department))];

  return (
    <div className="max-w-6xl mx-auto p-6 bg-slate-50 dark:bg-slate-900/50 dark:from-slate-900 dark:to-slate-800 min-h-screen">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6 mb-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-white dark:bg-dark-surface rounded-lg">
            <Heart className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
              AI Employee Engagement Analyzer
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Analyze employee engagement and identify improvement opportunities
            </p>
          </div>
        </div>

        {/* Department Filter */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Filter by Department
          </label>
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white"
          >
            <option value="all">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
        </div>

        {/* Employee Selection */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Select Employee
          </label>
          <select
            value={selectedEmployee}
            onChange={(e) => setSelectedEmployee(e.target.value)}
            className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white"
          >
            <option value="">Choose an employee...</option>
            {filteredEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} - {emp.department}
              </option>
            ))}
          </select>
          {employees.length === 0 && (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              There are no employees available yet. Add employees in Manage Employees to run this analysis.
            </p>
          )}
        </div>

        {/* Analyze Button */}
        <button
          onClick={handleAnalyze}
          disabled={!selectedEmployee || isAnalyzing}
          className={`w-full py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2 ${
            !selectedEmployee || isAnalyzing
              ? 'bg-slate-400 text-slate-600 cursor-not-allowed'
              : 'bg-brand-600 dark:bg-brand-700 hover:bg-brand-700 dark:hover:bg-brand-600 text-white shadow-sm hover:shadow-xs transform '
          }`}
        >
          {isAnalyzing ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              Analyzing...
            </>
          ) : (
            <>
              <Brain className="w-5 h-5" />
              Analyze Engagement
            </>
          )}
        </button>
      </div>

      {/* Analysis Results */}
      {analysis && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6">
          <div className="flex items-center gap-3 mb-6">
            <Users className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">
              Engagement Analysis for {analysis.name}
            </h2>
          </div>

          {/* Engagement Score */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-2">
                Overall Engagement Score
              </h3>
              <div className={`text-6xl font-bold mb-2 ${getEngagementColor(analysis.overallEngagement)}`}>
                {analysis.overallEngagement}%
              </div>
              <p className={`text-lg font-semibold ${getEngagementColor(analysis.overallEngagement)}`}>
                {getEngagementLabel(analysis.overallEngagement)}
              </p>
            </div>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <BarChart3 className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Attendance Score</span>
              </div>
              <p className={`text-2xl font-bold ${getEngagementColor(analysis.attendanceScore)}`}>
                {analysis.attendanceScore}%
              </p>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Project Participation</span>
              </div>
              <p className={`text-2xl font-bold ${getEngagementColor(analysis.projectParticipation)}`}>
                {analysis.projectParticipation}%
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Heart className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Feedback Score</span>
              </div>
              <p className={`text-2xl font-bold ${getEngagementColor(analysis.feedbackScore)}`}>
                {analysis.feedbackScore}%
              </p>
            </div>

            <div className={`rounded-lg p-4 ${getRiskLevelColor(analysis.riskLevel)}`}>
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-5 h-5" />
                <span className="text-sm font-medium">Risk Level</span>
              </div>
              <p className="text-2xl font-bold capitalize">
                {analysis.riskLevel}
              </p>
            </div>
          </div>

          {/* Engagement Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-brand-600" />
                Engagement Metrics Breakdown
              </h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm text-slate-600 dark:text-slate-400 mb-1">
                    <span>Attendance</span>
                    <span>{analysis.attendanceScore}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-600 rounded-full h-2">
                    <div 
                      className="bg-brand-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${analysis.attendanceScore}%` }}
                    ></div>
                  </div>
                </div>
                
                <div>
                  <div className="flex justify-between text-sm text-slate-600 dark:text-slate-400 mb-1">
                    <span>Project Participation</span>
                    <span>{analysis.projectParticipation}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-600 rounded-full h-2">
                    <div 
                      className="bg-green-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${analysis.projectParticipation}%` }}
                    ></div>
                  </div>
                </div>
                
                <div>
                  <div className="flex justify-between text-sm text-slate-600 dark:text-slate-400 mb-1">
                    <span>Feedback</span>
                    <span>{analysis.feedbackScore}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-600 rounded-full h-2">
                    <div 
                      className="bg-brand-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${analysis.feedbackScore}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <Brain className="w-5 h-5 text-green-600" />
                AI Recommendations
              </h3>
              <div className="space-y-3">
                {analysis.recommendations.map((recommendation, index) => (
                  <div key={index} className="flex items-start gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                    <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                    <p className="text-slate-700 dark:text-slate-300 text-sm">{recommendation}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Risk Assessment */}
          <div className={`rounded-lg p-6 mb-6 ${getRiskLevelColor(analysis.riskLevel)}`}>
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Risk Assessment
            </h3>
            <div className="space-y-2">
              {analysis.riskLevel === 'high' && (
                <>
                  <p className="font-medium">High Risk - Immediate Action Required</p>
                  <p className="text-sm opacity-90">
                    This employee shows signs of disengagement. Schedule an urgent one-on-one meeting to address concerns and create an improvement plan.
                  </p>
                </>
              )}
              {analysis.riskLevel === 'medium' && (
                <>
                  <p className="font-medium">Medium Risk - Monitor Closely</p>
                  <p className="text-sm opacity-90">
                    This employee has some engagement concerns. Regular check-ins and support are recommended.
                  </p>
                </>
              )}
              {analysis.riskLevel === 'low' && (
                <>
                  <p className="font-medium">Low Risk - Continue Current Approach</p>
                  <p className="text-sm opacity-90">
                    This employee is well-engaged. Continue providing opportunities for growth and recognition.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Engagement Insights */}
          <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Engagement Insights
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Current Status</p>
                <p className={`font-semibold ${getEngagementColor(analysis.overallEngagement)}`}>
                  {getEngagementLabel(analysis.overallEngagement)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Risk Level</p>
                <p className={`font-semibold capitalize ${analysis.riskLevel === 'high' ? 'text-red-600' : analysis.riskLevel === 'medium' ? 'text-amber-600' : 'text-green-600'}`}>
                  {analysis.riskLevel}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Strongest Area</p>
                <p className="font-semibold text-slate-800 dark:text-white">
                  {analysis.attendanceScore >= analysis.projectParticipation && analysis.attendanceScore >= analysis.feedbackScore 
                    ? 'Attendance' 
                    : analysis.projectParticipation >= analysis.feedbackScore 
                    ? 'Project Participation' 
                    : 'Feedback'}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Improvement Area</p>
                <p className="font-semibold text-slate-800 dark:text-white">
                  {analysis.attendanceScore <= analysis.projectParticipation && analysis.attendanceScore <= analysis.feedbackScore 
                    ? 'Attendance' 
                    : analysis.projectParticipation <= analysis.feedbackScore 
                    ? 'Project Participation' 
                    : 'Feedback'}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4">
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Heart className="w-5 h-5" />
              Create Engagement Plan
            </button>
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Generate Report
            </button>
            <button className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Users className="w-5 h-5" />
              Schedule Check-in
            </button>
          </div>
          <AgenticInsightsPanel feature="engagement-analysis" employeeId={selectedEmployee} metrics={analysis} />
        </div>
      )}
    </div>
  );
};

export default EmployeeEngagementAnalyzer; 