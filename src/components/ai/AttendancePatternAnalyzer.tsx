import React, { useState, useEffect } from 'react';
import { analyzeAttendancePatterns, AttendancePattern } from '../../lib/aiUtils';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { TrendingUp, TrendingDown, Minus, Calendar, AlertTriangle, CheckCircle, Clock, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import AgenticInsightsPanel from './AgenticInsightsPanel';

interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
}

const AttendancePatternAnalyzer: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('');
  const [analysis, setAnalysis] = useState<AttendancePattern | null>(null);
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
      const result = await analyzeAttendancePatterns(selectedEmployee);
      setAnalysis(result);
      toast.success('Attendance pattern analysis completed!');
    } catch (error) {
      console.error('Error analyzing attendance:', error);
      toast.error('Failed to analyze attendance patterns');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improving':
        return <TrendingUp className="w-5 h-5 text-green-600" />;
      case 'declining':
        return <TrendingDown className="w-5 h-5 text-red-600" />;
      default:
        return <Minus className="w-5 h-5 text-slate-600" />;
    }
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

  const getConsistencyColor = (consistency: number) => {
    if (consistency >= 80) return 'text-green-600';
    if (consistency >= 60) return 'text-amber-600';
    return 'text-red-600';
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
            <Calendar className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
              AI Attendance Pattern Analyzer
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Analyze employee attendance patterns and identify trends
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
              <Calendar className="w-5 h-5" />
              Analyze Attendance Patterns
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
              Attendance Analysis for {analysis.name}
            </h2>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Present Days</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">
                {analysis.presentDays}
              </p>
            </div>

            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Absent Days</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">
                {analysis.absentDays}
              </p>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Consistency</span>
              </div>
              <p className={`text-2xl font-bold ${getConsistencyColor(analysis.consistency)}`}>
                {analysis.consistency}%
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Total Days</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">
                {analysis.totalDays}
              </p>
            </div>
          </div>

          {/* Trend and Risk Analysis */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <div className="flex items-center gap-3 mb-4">
                {getTrendIcon(analysis.trend)}
                <h3 className="text-lg font-semibold text-slate-800 dark:text-white">
                  Attendance Trend
                </h3>
              </div>
              <p className="text-slate-600 dark:text-slate-400 mb-2">
                The attendance pattern is currently <span className="font-semibold capitalize">{analysis.trend}</span>
              </p>
              {analysis.trend === 'improving' && (
                <p className="text-green-600 text-sm">Positive trend - consider recognition</p>
              )}
              {analysis.trend === 'declining' && (
                <p className="text-red-600 text-sm">Negative trend - intervention needed</p>
              )}
              {analysis.trend === 'stable' && (
                <p className="text-brand-600 text-sm">Stable pattern - monitor for changes</p>
              )}
            </div>

            <div className={`rounded-lg p-6 ${getRiskLevelColor(analysis.riskLevel)}`}>
              <div className="flex items-center gap-3 mb-4">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="text-lg font-semibold">Risk Assessment</h3>
              </div>
              <p className="mb-2">
                Risk Level: <span className="font-semibold capitalize">{analysis.riskLevel}</span>
              </p>
              {analysis.riskLevel === 'high' && (
                <p className="text-sm">Immediate attention required</p>
              )}
              {analysis.riskLevel === 'medium' && (
                <p className="text-sm">Monitor closely</p>
              )}
              {analysis.riskLevel === 'low' && (
                <p className="text-sm">Low risk - continue monitoring</p>
              )}
            </div>
          </div>

          {/* Detailed Statistics */}
          <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Detailed Statistics
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Attendance Rate</p>
                <p className="text-xl font-bold text-slate-800 dark:text-white">
                  {analysis.totalDays > 0 ? Math.round((analysis.presentDays / analysis.totalDays) * 100) : 0}%
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Average Work Hours</p>
                <p className="text-xl font-bold text-slate-800 dark:text-white">
                  {analysis.averageWorkHours}h/day
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Late Days</p>
                <p className="text-xl font-bold text-slate-800 dark:text-white">
                  {analysis.lateDays}
                </p>
              </div>
            </div>
          </div>

          {/* Recommendations */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              AI Recommendations
            </h3>
            <div className="space-y-3">
              {analysis.riskLevel === 'high' && (
                <div className="flex items-start gap-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-red-800 dark:text-red-200">Immediate Action Required</p>
                    <p className="text-sm text-red-600 dark:text-red-300">
                      Schedule a one-on-one meeting to discuss attendance concerns and create an improvement plan.
                    </p>
                  </div>
                </div>
              )}
              
              {analysis.consistency < 80 && (
                <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                  <Clock className="w-5 h-5 text-amber-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-800 dark:text-amber-200">Improve Consistency</p>
                    <p className="text-sm text-amber-600 dark:text-amber-300">
                      Implement flexible work arrangements or address underlying issues affecting attendance.
                    </p>
                  </div>
                </div>
              )}

              {analysis.trend === 'improving' && (
                <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-green-800 dark:text-green-200">Positive Trend</p>
                    <p className="text-sm text-green-600 dark:text-green-300">
                      Recognize the improvement and consider rewards or advancement opportunities.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3 p-3 bg-brand-50 dark:bg-brand-900/20 rounded-lg">
                <Calendar className="w-5 h-5 text-brand-600 mt-0.5" />
                <div>
                  <p className="font-medium text-brand-800 dark:text-brand-200">Regular Monitoring</p>
                  <p className="text-sm text-brand-600 dark:text-brand-300">
                    Continue monitoring attendance patterns and provide regular feedback.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 mt-6">
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Calendar className="w-5 h-5" />
              Generate Report
            </button>
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Users className="w-5 h-5" />
              Schedule Meeting
            </button>
            <button className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <CheckCircle className="w-5 h-5" />
              Create Action Plan
            </button>
          </div>
          <AgenticInsightsPanel feature="attendance-analysis" employeeId={selectedEmployee} metrics={analysis} />
        </div>
      )}
    </div>
  );
};

export default AttendancePatternAnalyzer; 