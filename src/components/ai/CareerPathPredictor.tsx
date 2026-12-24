import React, { useState, useEffect } from 'react';
import { predictCareerPath, CareerPathPrediction } from '../../lib/aiUtils';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { TrendingUp, Target, Brain, AlertTriangle, CheckCircle, BarChart3, Clock, Award, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import AgenticInsightsPanel from './AgenticInsightsPanel';

interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
}

const CareerPathPredictor: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('');
  const [prediction, setPrediction] = useState<CareerPathPrediction | null>(null);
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
      const result = await predictCareerPath(selectedEmployee);
      setPrediction(result);
      toast.success('Career path prediction completed!');
    } catch (error) {
      console.error('Error predicting career path:', error);
      toast.error('Failed to predict career path');
    } finally {
      setIsPredicting(false);
    }
  };

  const getReadinessColor = (score: number) => {
    if (score >= 85) return 'text-green-600';
    if (score >= 70) return 'text-brand-600';
    if (score >= 50) return 'text-amber-600';
    return 'text-red-600';
  };

  const getReadinessLabel = (score: number) => {
    if (score >= 85) return 'Ready for Promotion';
    if (score >= 70) return 'Nearly Ready';
    if (score >= 50) return 'Needs Development';
    return 'Requires Significant Growth';
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return 'text-green-600';
    if (confidence >= 60) return 'text-amber-600';
    return 'text-red-600';
  };

  const getTimelineColor = (months: number) => {
    if (months <= 6) return 'text-green-600';
    if (months <= 12) return 'text-brand-600';
    if (months <= 18) return 'text-amber-600';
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
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
              AI Career Path Predictor
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Predict career progression and provide development recommendations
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
              Predict Career Path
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
              Career Path Prediction for {prediction.name}
            </h2>
          </div>

          {/* Career Progression Overview */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-white dark:bg-dark-surface rounded-full mb-4">
                <Award className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">
                Career Progression
              </h3>
              <div className="flex items-center justify-center gap-4 text-lg">
                <span className="text-slate-600 dark:text-slate-400">{prediction.currentRole}</span>
                <TrendingUp className="w-6 h-6 text-brand-600" />
                <span className="font-semibold text-brand-600">{prediction.predictedNextRole}</span>
              </div>
            </div>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Readiness Score</span>
              </div>
              <p className={`text-2xl font-bold ${getReadinessColor(prediction.readinessScore)}`}>
                {prediction.readinessScore}%
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {getReadinessLabel(prediction.readinessScore)}
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <BarChart3 className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Prediction Confidence</span>
              </div>
              <p className={`text-2xl font-bold ${getConfidenceColor(prediction.confidence)}`}>
                {prediction.confidence}%
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Time to Promotion</span>
              </div>
              <p className={`text-2xl font-bold ${getTimelineColor(prediction.timeToPromotion)}`}>
                {prediction.timeToPromotion} months
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Required Skills</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">
                {prediction.requiredSkills.length}
              </p>
            </div>
          </div>

          {/* Career Path Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <Target className="w-5 h-5 text-green-600" />
                Required Skills
              </h3>
              <div className="space-y-3">
                {prediction.requiredSkills.map((skill, index) => (
                  <div key={index} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    <span className="text-slate-700 dark:text-slate-300">{skill}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                Skill Gaps
              </h3>
              <div className="space-y-3">
                {prediction.skillGaps.length > 0 ? (
                  prediction.skillGaps.map((gap, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                      <AlertTriangle className="w-5 h-5 text-red-500" />
                      <span className="text-slate-700 dark:text-slate-300">{gap}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-green-600 dark:text-green-400 text-center py-4">
                    No significant skill gaps identified
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Development Plan */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Brain className="w-5 h-5 text-brand-600" />
              Development Plan
            </h3>
            <div className="space-y-3">
              {prediction.developmentPlan.map((plan, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                  <div className="w-6 h-6 bg-brand-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
                    {index + 1}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{plan}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Career Timeline */}
          <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Career Timeline
            </h3>
            <div className="relative">
              <div className="flex items-center justify-between mb-4">
                <div className="text-center">
                  <div className="w-4 h-4 bg-brand-500 rounded-full"></div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">Current</p>
                  <p className="font-semibold text-slate-800 dark:text-white">{prediction.currentRole}</p>
                </div>
                <div className="flex-1 h-1 bg-slate-300 dark:bg-slate-600 mx-4 relative">
                  <div 
                    className="h-1 bg-brand-500 transition-all duration-1000"
                    style={{ width: `${Math.min(100, (prediction.timeToPromotion / 36) * 100)}%` }}
                  ></div>
                </div>
                <div className="text-center">
                  <div className="w-4 h-4 bg-green-500 rounded-full"></div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">Target</p>
                  <p className="font-semibold text-slate-800 dark:text-white">{prediction.predictedNextRole}</p>
                </div>
              </div>
              <div className="text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Estimated timeline: <span className="font-semibold">{prediction.timeToPromotion} months</span>
                </p>
              </div>
            </div>
          </div>

          {/* Readiness Analysis */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Readiness Analysis
            </h3>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm text-slate-600 dark:text-slate-400 mb-1">
                  <span>Promotion Readiness</span>
                  <span>{prediction.readinessScore}%</span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-600 rounded-full h-3">
                  <div 
                    className={`h-3 rounded-full transition-all duration-500 ${getReadinessColor(prediction.readinessScore).replace('text-', 'bg-').replace('-600', '-500')}`}
                    style={{ width: `${prediction.readinessScore}%` }}
                  ></div>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Current Status</p>
                  <p className={`font-semibold ${getReadinessColor(prediction.readinessScore)}`}>
                    {getReadinessLabel(prediction.readinessScore)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Confidence Level</p>
                  <p className={`font-semibold ${getConfidenceColor(prediction.confidence)}`}>
                    {prediction.confidence >= 80 ? 'High' : prediction.confidence >= 60 ? 'Medium' : 'Low'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <AgenticInsightsPanel feature="career-path-prediction" employeeId={selectedEmployee} metrics={prediction} />

          {/* Action Buttons */}
          <div className="flex gap-4">
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Target className="w-5 h-5" />
              Create Development Plan
            </button>
            <button className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Award className="w-5 h-5" />
              Schedule Review
            </button>
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Generate Report
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CareerPathPredictor; 