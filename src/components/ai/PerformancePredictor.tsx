import React, { useState, useEffect } from 'react';
import { predictPerformance, PerformancePrediction } from '../../lib/aiUtils';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { TrendingUp, TrendingDown, Target, Brain, AlertTriangle, CheckCircle, BarChart3, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import AgenticInsightsPanel from './AgenticInsightsPanel';

interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
}

const PerformancePredictor: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('');
  const [prediction, setPrediction] = useState<PerformancePrediction | null>(null);
  const [isPredicting, setIsPredicting] = useState(false);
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

  const handlePredict = async () => {
    if (!selectedEmployee) {
      toast.error('Please select an employee');
      return;
    }

    setIsPredicting(true);
    try {
      const result = await predictPerformance(selectedEmployee);
      setPrediction(result);
      toast.success('Performance prediction completed!');
    } catch (error) {
      console.error('Error predicting performance:', error);
      toast.error('Failed to predict performance');
    } finally {
      setIsPredicting(false);
    }
  };

  const getPerformanceColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-amber-600';
    return 'text-red-600';
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return 'text-green-600';
    if (confidence >= 60) return 'text-amber-600';
    return 'text-red-600';
  };

  const getPerformanceLabel = (score: number) => {
    if (score >= 90) return 'Excellent';
    if (score >= 80) return 'Good';
    if (score >= 70) return 'Average';
    if (score >= 60) return 'Below Average';
    return 'Poor';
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
            <Brain className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
              AI Performance Predictor
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Predict employee performance and identify improvement opportunities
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

        {/* Predict Button */}
        <button
          onClick={handlePredict}
          disabled={!selectedEmployee || isPredicting}
          className={`w-full py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2 ${
            !selectedEmployee || isPredicting
              ? 'bg-slate-400 text-slate-600 cursor-not-allowed'
              : 'bg-brand-600 dark:bg-brand-700 hover:bg-brand-700 dark:hover:bg-brand-600 text-white shadow-sm hover:shadow-xs transform '
          }`}
        >
          {isPredicting ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              Predicting...
            </>
          ) : (
            <>
              <Brain className="w-5 h-5" />
              Predict Performance
            </>
          )}
        </button>
      </div>

      {/* Prediction Results */}
      {prediction && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6">
          <div className="flex items-center gap-3 mb-6">
            <Target className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">
              Performance Prediction for {prediction.name}
            </h2>
          </div>

          {/* Performance Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <BarChart3 className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Current Performance</span>
              </div>
              <p className={`text-2xl font-bold ${getPerformanceColor(prediction.currentPerformance)}`}>
                {prediction.currentPerformance}%
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {getPerformanceLabel(prediction.currentPerformance)}
              </p>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Predicted Performance</span>
              </div>
              <p className={`text-2xl font-bold ${getPerformanceColor(prediction.predictedPerformance)}`}>
                {prediction.predictedPerformance}%
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {getPerformanceLabel(prediction.predictedPerformance)}
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Prediction Confidence</span>
              </div>
              <p className={`text-2xl font-bold ${getConfidenceColor(prediction.confidence)}`}>
                {prediction.confidence}%
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {prediction.confidence >= 80 ? 'High' : prediction.confidence >= 60 ? 'Medium' : 'Low'}
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Performance Change</span>
              </div>
              <p className={`text-2xl font-bold ${prediction.predictedPerformance > prediction.currentPerformance ? 'text-green-600' : prediction.predictedPerformance < prediction.currentPerformance ? 'text-red-600' : 'text-slate-600'}`}>
                {prediction.predictedPerformance > prediction.currentPerformance ? '+' : ''}
                {prediction.predictedPerformance - prediction.currentPerformance}%
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {prediction.predictedPerformance > prediction.currentPerformance ? 'Improving' : prediction.predictedPerformance < prediction.currentPerformance ? 'Declining' : 'Stable'}
              </p>
            </div>
          </div>

          {/* Performance Analysis */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-brand-600" />
                Key Factors
              </h3>
              <div className="space-y-2">
                {prediction.factors.map((factor, index) => (
                  <div key={index} className="flex items-start gap-2">
                    <div className="w-2 h-2 bg-brand-500 rounded-full mt-2"></div>
                    <p className="text-slate-600 dark:text-slate-400 text-sm">{factor}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                Risk Factors
              </h3>
              <div className="space-y-2">
                {prediction.riskFactors.length > 0 ? (
                  prediction.riskFactors.map((risk, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <div className="w-2 h-2 bg-red-500 rounded-full mt-2"></div>
                      <p className="text-slate-600 dark:text-slate-400 text-sm">{risk}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-green-600 dark:text-green-400 text-sm">No significant risk factors identified</p>
                )}
              </div>
            </div>
          </div>

          {/* AI Recommendations */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Brain className="w-5 h-5 text-green-600" />
              AI Recommendations
            </h3>
            <div className="space-y-3">
              {prediction.recommendations.map((recommendation, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                  <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                  <p className="text-slate-700 dark:text-slate-300">{recommendation}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Performance Insights */}
          <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Performance Insights
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Current Status</p>
                <p className={`font-semibold ${getPerformanceColor(prediction.currentPerformance)}`}>
                  {getPerformanceLabel(prediction.currentPerformance)} ({prediction.currentPerformance}%)
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Predicted Status</p>
                <p className={`font-semibold ${getPerformanceColor(prediction.predictedPerformance)}`}>
                  {getPerformanceLabel(prediction.predictedPerformance)} ({prediction.predictedPerformance}%)
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Confidence Level</p>
                <p className={`font-semibold ${getConfidenceColor(prediction.confidence)}`}>
                  {prediction.confidence >= 80 ? 'High' : prediction.confidence >= 60 ? 'Medium' : 'Low'} ({prediction.confidence}%)
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Trend</p>
                <p className={`font-semibold ${prediction.predictedPerformance > prediction.currentPerformance ? 'text-green-600' : prediction.predictedPerformance < prediction.currentPerformance ? 'text-red-600' : 'text-slate-600'}`}>
                  {prediction.predictedPerformance > prediction.currentPerformance ? 'Improving' : prediction.predictedPerformance < prediction.currentPerformance ? 'Declining' : 'Stable'}
                </p>
              </div>
            </div>
          </div>

          <AgenticInsightsPanel feature="performance-prediction" employeeId={selectedEmployee} metrics={prediction} />

          {/* Action Buttons */}
          <div className="flex gap-4">
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Target className="w-5 h-5" />
              Create Action Plan
            </button>
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Generate Report
            </button>
            <button className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <CheckCircle className="w-5 h-5" />
              Schedule Review
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PerformancePredictor; 