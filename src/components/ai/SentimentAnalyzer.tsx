import React, { useState, useEffect } from 'react';
import { analyzeEmployeeSentiment, SentimentAnalysis } from '../../lib/aiUtils';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Heart, TrendingUp, TrendingDown, Minus, Smile, Frown, Meh, Brain, AlertTriangle, CheckCircle, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import AgenticInsightsPanel from './AgenticInsightsPanel';

interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
}

const SentimentAnalyzer: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('');
  const [analysis, setAnalysis] = useState<SentimentAnalysis | null>(null);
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
      const result = await analyzeEmployeeSentiment(selectedEmployee);
      setAnalysis(result);
      toast.success('Sentiment analysis completed!');
    } catch (error) {
      console.error('Error analyzing sentiment:', error);
      toast.error('Failed to analyze employee sentiment');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getSentimentIcon = (sentiment: string) => {
    switch (sentiment) {
      case 'positive':
        return <Smile className="w-6 h-6 text-green-600" />;
      case 'negative':
        return <Frown className="w-6 h-6 text-red-600" />;
      default:
        return <Meh className="w-6 h-6 text-amber-600" />;
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'positive':
        return 'text-green-600 bg-green-50 dark:bg-green-900/20';
      case 'negative':
        return 'text-red-600 bg-red-50 dark:bg-red-900/20';
      default:
        return 'text-amber-600 bg-amber-50 dark:bg-amber-900/20';
    }
  };

  const getSentimentScoreColor = (score: number) => {
    if (score > 20) return 'text-green-600';
    if (score < -20) return 'text-red-600';
    return 'text-amber-600';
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
              AI Employee Sentiment Analyzer
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Analyze employee sentiment and identify satisfaction trends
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
              Analyze Sentiment
            </>
          )}
        </button>
      </div>

      {/* Analysis Results */}
      {analysis && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6">
          <div className="flex items-center gap-3 mb-6">
            <MessageSquare className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">
              Sentiment Analysis for {analysis.name}
            </h2>
          </div>

          {/* Sentiment Overview */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-white dark:bg-dark-surface rounded-full mb-4">
                {getSentimentIcon(analysis.overallSentiment)}
              </div>
              <h3 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">
                {analysis.overallSentiment.charAt(0).toUpperCase() + analysis.overallSentiment.slice(1)} Sentiment
              </h3>
              <p className={`text-3xl font-bold ${getSentimentScoreColor(analysis.sentimentScore)}`}>
                {analysis.sentimentScore > 0 ? '+' : ''}{analysis.sentimentScore}
              </p>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                Sentiment Score (-100 to +100)
              </p>
            </div>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className={`rounded-lg p-4 ${getSentimentColor(analysis.overallSentiment)}`}>
              <div className="flex items-center gap-2 mb-2">
                {getSentimentIcon(analysis.overallSentiment)}
                <span className="text-sm font-medium">Overall Sentiment</span>
              </div>
              <p className="text-2xl font-bold capitalize">
                {analysis.overallSentiment}
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                {getTrendIcon(analysis.sentimentTrend)}
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Sentiment Trend</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white capitalize">
                {analysis.sentimentTrend}
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <MessageSquare className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Key Topics</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">
                {analysis.keyTopics.length}
              </p>
            </div>

            <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-5 h-5 text-brand-600" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Risk Factors</span>
              </div>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">
                {analysis.riskFactors.length}
              </p>
            </div>
          </div>

          {/* Key Topics Analysis */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-brand-600" />
                Key Topics Identified
              </h3>
              <div className="space-y-3">
                {analysis.keyTopics.length > 0 ? (
                  analysis.keyTopics.map((topic, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                      <div className="w-2 h-2 bg-brand-500 rounded-full"></div>
                      <span className="text-slate-700 dark:text-slate-300">{topic}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500 dark:text-slate-400 text-center py-4">
                    No specific topics identified
                  </p>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-dark-surface rounded-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                Risk Factors
              </h3>
              <div className="space-y-3">
                {analysis.riskFactors.length > 0 ? (
                  analysis.riskFactors.map((risk, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      <span className="text-slate-700 dark:text-slate-300">{risk}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-green-600 dark:text-green-400 text-center py-4">
                    No significant risk factors identified
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Sentiment Insights */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Brain className="w-5 h-5 text-green-600" />
              AI Recommendations
            </h3>
            <div className="space-y-3">
              {analysis.recommendations.map((recommendation, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                  <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                  <p className="text-slate-700 dark:text-slate-300">{recommendation}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Sentiment Breakdown */}
          <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Sentiment Analysis Breakdown
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Current Sentiment</p>
                <p className={`text-lg font-semibold capitalize ${getSentimentColor(analysis.overallSentiment).split(' ')[0]}`}>
                  {analysis.overallSentiment}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Sentiment Trend</p>
                <p className="text-lg font-semibold text-slate-800 dark:text-white capitalize">
                  {analysis.sentimentTrend}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Sentiment Score</p>
                <p className={`text-lg font-semibold ${getSentimentScoreColor(analysis.sentimentScore)}`}>
                  {analysis.sentimentScore > 0 ? '+' : ''}{analysis.sentimentScore}/100
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Analysis Confidence</p>
                <p className="text-lg font-semibold text-slate-800 dark:text-white">
                  {Math.abs(analysis.sentimentScore) > 30 ? 'High' : Math.abs(analysis.sentimentScore) > 15 ? 'Medium' : 'Low'}
                </p>
              </div>
            </div>
          </div>

          <AgenticInsightsPanel feature="sentiment-analysis" employeeId={selectedEmployee} metrics={analysis} />

          {/* Action Buttons */}
          <div className="flex gap-4">
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Heart className="w-5 h-5" />
              Create Action Plan
            </button>
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Schedule Check-in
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

export default SentimentAnalyzer; 