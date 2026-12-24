import React, { useState, useEffect } from 'react';
import { analyzeRetentionRisk, RetentionRiskAnalysis } from '../../lib/aiUtils';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { AlertTriangle, TrendingDown, Users, Brain, CheckCircle, BarChart3, Clock, DollarSign, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import AgenticInsightsPanel from './AgenticInsightsPanel';

interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
}

const RetentionRiskAnalyzer: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('');
  const [analysis, setAnalysis] = useState<RetentionRiskAnalysis | null>(null);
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
      const result = await analyzeRetentionRisk(selectedEmployee);
      setAnalysis(result);
      toast.success('Retention risk analysis completed!');
    } catch (error) {
      console.error('Error analyzing retention risk:', error);
      toast.error('Failed to analyze retention risk');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'critical':
        return 'text-red-600 bg-red-50 dark:bg-red-900/20';
      case 'high':
        return 'text-brand-600 bg-brand-50 dark:bg-brand-900/20';
      case 'medium':
        return 'text-amber-600 bg-amber-50 dark:bg-amber-900/20';
      default:
        return 'text-green-600 bg-green-50 dark:bg-green-900/20';
    }
  };

  const getRiskIcon = (risk: string) => {
    switch (risk) {
      case 'critical':
        return <AlertTriangle className="w-6 h-6 text-red-600" />;
      case 'high':
        return <TrendingDown className="w-6 h-6 text-brand-600" />;
      case 'medium':
        return <AlertTriangle className="w-6 h-6 text-amber-600" />;
      default:
        return <Shield className="w-6 h-6 text-green-600" />;
    }
  };

  const getRiskScoreColor = (score: number) => {
    if (score >= 70) return 'text-red-600';
    if (score >= 50) return 'text-brand-600';
    if (score >= 30) return 'text-amber-600';
    return 'text-green-600';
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
            <AlertTriangle className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
              AI Retention Risk Analyzer
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Identify employees at risk of leaving and create intervention strategies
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
            className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-slate-700 dark:text-white"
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
            className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-slate-700 dark:text-white"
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
              Analyze Retention Risk
            </>
          )}
        </button>
      </div>

      {/* Analysis Results */}
      {analysis && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6">
          <div className="flex items-center gap-3 mb-6">
            <Users className="w-6 h-6 text-red-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">
              Retention Risk Analysis for {analysis.name}
            </h2>
          </div>

          {/* Risk Overview */}
          <div className={`rounded-lg p-6 mb-6 ${getRiskColor(analysis.retentionRisk)}`}>
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-white dark:bg-dark-surface rounded-full mb-4">
                {getRiskIcon(analysis.retentionRisk)}
              </div>
              <h3 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">
                {analysis.retentionRisk.charAt(0).toUpperCase() + analysis.retentionRisk.slice(1)} Risk
              </h3>
              <p className={`text-3xl font-bold ${getRiskScoreColor(analysis.riskScore)}`}>
                {analysis.riskScore}/100
              </p>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                Retention Probability: {analysis.retentionProbability}%
              </p>
            </div>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className={`rounded-lg p-4 ${getRiskColor(analysis.retentionRisk)}`}>
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-5 h-5" />
                <span className="text-sm font-medium">Risk Level</span>
              </div>
              <p className="text-2xl font-bold capitalize">
                {analysis.retentionRisk}
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <BarChart3 className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Risk Score</span>
              </div>
              <p className={`text-2xl font-bold ${getRiskScoreColor(analysis.riskScore)}`}>
                {analysis.riskScore}
              </p>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Retention Probability</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">
                {analysis.retentionProbability}%
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Replacement Cost</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">
                ₹{analysis.costOfReplacement.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Risk Factors and Interventions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                Risk Factors
              </h3>
              <div className="space-y-3">
                {analysis.riskFactors.length > 0 ? (
                  analysis.riskFactors.map((factor, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      <span className="text-slate-700 dark:text-slate-300">{factor}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-green-600 dark:text-green-400 text-center py-4">
                    No significant risk factors identified
                  </p>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <Brain className="w-5 h-5 text-green-600" />
                Intervention Strategies
              </h3>
              <div className="space-y-3">
                {analysis.interventionStrategies.map((strategy, index) => (
                  <div key={index} className="flex items-start gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                    <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                    <p className="text-slate-700 dark:text-slate-300">{strategy}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Timeline and Cost Analysis */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-brand-600" />
              Intervention Timeline & Cost Analysis
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-semibold text-slate-800 dark:text-white mb-3">Timeline</h4>
                <div className="bg-white dark:bg-slate-700 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-brand-600" />
                    <div>
                      <p className="font-medium text-slate-800 dark:text-white">{analysis.timeline}</p>
                      <p className="text-sm text-slate-600 dark:text-slate-400">Recommended intervention period</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div>
                <h4 className="font-semibold text-slate-800 dark:text-white mb-3">Cost Analysis</h4>
                <div className="bg-white dark:bg-slate-700 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <DollarSign className="w-5 h-5 text-green-600" />
                    <div>
                      <p className="font-medium text-slate-800 dark:text-white">
                        ₹{analysis.costOfReplacement.toLocaleString()}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-400">Cost of employee replacement</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Risk Assessment Summary */}
          <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Risk Assessment Summary
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Current Risk Level</p>
                <p className={`font-semibold capitalize ${getRiskColor(analysis.retentionRisk).split(' ')[0]}`}>
                  {analysis.retentionRisk}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Risk Score</p>
                <p className={`font-semibold ${getRiskScoreColor(analysis.riskScore)}`}>
                  {analysis.riskScore}/100
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Retention Probability</p>
                <p className="font-semibold text-slate-800 dark:text-white">
                  {analysis.retentionProbability}%
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Intervention Urgency</p>
                <p className={`font-semibold ${analysis.retentionRisk === 'critical' ? 'text-red-600' : analysis.retentionRisk === 'high' ? 'text-brand-600' : analysis.retentionRisk === 'medium' ? 'text-amber-600' : 'text-green-600'}`}>
                  {analysis.retentionRisk === 'critical' ? 'Immediate' : analysis.retentionRisk === 'high' ? 'High' : analysis.retentionRisk === 'medium' ? 'Medium' : 'Low'}
                </p>
              </div>
            </div>
          </div>

          <AgenticInsightsPanel feature="retention-risk-analysis" employeeId={selectedEmployee} metrics={analysis} />

          {/* Action Buttons */}
          <div className="flex gap-4">
            <button className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Create Intervention Plan
            </button>
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Users className="w-5 h-5" />
              Schedule Meeting
            </button>
            <button className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <CheckCircle className="w-5 h-5" />
              Generate Report
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default RetentionRiskAnalyzer; 