import React, { useState } from 'react';
import { Brain, TrendingUp, Calendar, Users, Target, Heart, Clock, Zap, BarChart3, Settings, ArrowRight, AlertTriangle } from 'lucide-react';
import SalaryOptimizationAssistant from './SalaryOptimizationAssistant';
import AttendancePatternAnalyzer from './AttendancePatternAnalyzer';
import PerformancePredictor from './PerformancePredictor';
import WorkloadBalancer from './WorkloadBalancer';
import EmployeeEngagementAnalyzer from './EmployeeEngagementAnalyzer';
import SmartSchedulingAssistant from './SmartSchedulingAssistant';
import SentimentAnalyzer from './SentimentAnalyzer';
import CareerPathPredictor from './CareerPathPredictor';
import RetentionRiskAnalyzer from './RetentionRiskAnalyzer';
import AdvancedAIAnalyzer from './AdvancedAIAnalyzers';

type AIFeature = 
  | 'dashboard'
  | 'salary-optimization'
  | 'attendance-analysis'
  | 'performance-prediction'
  | 'workload-balance'
  | 'engagement-analysis'
  | 'smart-scheduling'
  | 'sentiment-analysis'
  | 'career-path-prediction'
  | 'retention-risk-analysis'
  | 'team-compatibility'
  | 'productivity-optimizer'
  | 'skills-gap'
  | 'team-conflicts'
  | 'learning-path';

const AIDashboard: React.FC = () => {
  const [activeFeature, setActiveFeature] = useState<AIFeature>('dashboard');

  const aiFeatures = [
    {
      id: 'salary-optimization' as AIFeature,
      title: 'Salary Optimization',
      description: 'AI-powered salary recommendations based on performance',
      icon: TrendingUp,
      color: 'from-green-500 to-brand-600',
      bgColor: 'from-green-50 to-brand-100',
      stats: 'Optimize compensation'
    },
    {
      id: 'attendance-analysis' as AIFeature,
      title: 'Attendance Analysis',
      description: 'Analyze attendance patterns and identify trends',
      icon: Calendar,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Pattern recognition'
    },
    {
      id: 'performance-prediction' as AIFeature,
      title: 'Performance Predictor',
      description: 'Predict future performance and identify risks',
      icon: Target,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Predictive analytics'
    },
    {
      id: 'workload-balance' as AIFeature,
      title: 'Workload Balancer',
      description: 'Balance workload across teams and departments',
      icon: Users,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Resource optimization'
    },
    {
      id: 'engagement-analysis' as AIFeature,
      title: 'Engagement Analyzer',
      description: 'Analyze employee engagement and satisfaction',
      icon: Heart,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Engagement metrics'
    },
    {
      id: 'smart-scheduling' as AIFeature,
      title: 'Smart Scheduling',
      description: 'Intelligent shift scheduling and planning',
      icon: Clock,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Optimal scheduling'
    },
    {
      id: 'sentiment-analysis' as AIFeature,
      title: 'Sentiment Analyzer',
      description: 'Analyze employee sentiment and satisfaction',
      icon: Heart,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Mood analysis'
    },
    {
      id: 'career-path-prediction' as AIFeature,
      title: 'Career Path Predictor',
      description: 'Predict career progression and development paths',
      icon: TrendingUp,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Career planning'
    },
    {
      id: 'retention-risk-analysis' as AIFeature,
      title: 'Retention Risk Analyzer',
      description: 'Identify employees at risk of leaving',
      icon: AlertTriangle,
      color: 'from-red-500 to-brand-600',
      bgColor: 'from-red-50 to-brand-100',
      stats: 'Risk mitigation'
    },
    {
      id: 'team-compatibility' as AIFeature,
      title: 'Team Compatibility',
      description: 'Analyze department synergy and collaboration balance',
      icon: Users,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Team synergy'
    },
    {
      id: 'productivity-optimizer' as AIFeature,
      title: 'Productivity Optimizer',
      description: 'Evaluate task completion and focus optimization',
      icon: Zap,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Output efficiency'
    },
    {
      id: 'skills-gap' as AIFeature,
      title: 'Skills Gap Analyzer',
      description: 'Identify skill gaps against target role expectations',
      icon: Target,
      color: 'from-emerald-500 to-brand-600',
      bgColor: 'from-emerald-50 to-brand-100',
      stats: 'Capability mapping'
    },
    {
      id: 'team-conflicts' as AIFeature,
      title: 'Team Conflicts Predictor',
      description: 'Detect workload and leave overlap risks early',
      icon: AlertTriangle,
      color: 'from-rose-500 to-red-600',
      bgColor: 'from-rose-50 to-red-100',
      stats: 'Conflict prevention'
    },
    {
      id: 'learning-path' as AIFeature,
      title: 'Learning Path Recommender',
      description: 'Recommend tailored courses and upskilling paths',
      icon: BarChart3,
      color: 'bg-white dark:bg-dark-surface',
      bgColor: 'bg-white dark:bg-dark-surface',
      stats: 'Upskilling plan'
    }
  ];

  const renderActiveFeature = () => {
    switch (activeFeature) {
      case 'salary-optimization':
        return <SalaryOptimizationAssistant />;
      case 'attendance-analysis':
        return <AttendancePatternAnalyzer />;
      case 'performance-prediction':
        return <PerformancePredictor />;
      case 'workload-balance':
        return <WorkloadBalancer />;
      case 'engagement-analysis':
        return <EmployeeEngagementAnalyzer />;
      case 'smart-scheduling':
        return <SmartSchedulingAssistant />;
      case 'sentiment-analysis':
        return <SentimentAnalyzer />;
      case 'career-path-prediction':
        return <CareerPathPredictor />;
      case 'retention-risk-analysis':
        return <RetentionRiskAnalyzer />;
      case 'team-compatibility':
      case 'productivity-optimizer':
      case 'skills-gap':
      case 'team-conflicts':
      case 'learning-path':
        return <AdvancedAIAnalyzer mode={activeFeature} />;
      default:
        return (
          <div className="max-w-7xl mx-auto">
            {/* Welcome Section */}
            <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs p-6 mb-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 rounded-xl border border-brand-200/60 dark:border-brand-800/50">
                    <Brain className="w-6 h-6" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
                      AI-Powered HR Analytics
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                      Deterministic workforce analytics paired with Groq explainability.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-brand-500" />
                    <span>Real-time Analysis</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-brand-500" />
                    <span>Predictive Insights</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Settings className="w-4 h-4 text-emerald-500" />
                    <span>Enterprise Controls</span>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Features Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {aiFeatures.map((feature) => (
                <div
                  key={feature.id}
                  onClick={() => setActiveFeature(feature.id)}
                  className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 cursor-pointer transition-colors hover:border-brand-300 dark:hover:border-brand-700 group"
                >
                  <div className="inline-flex items-center justify-center w-10 h-10 bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300 rounded-lg mb-4 border border-brand-200/60 dark:border-brand-800/50">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1.5 group-hover:text-brand-600 dark:group-hover:text-brand-300 transition-colors">
                    {feature.title}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 mb-4 text-sm">
                    {feature.description}
                  </p>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {feature.stats}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600 dark:group-hover:text-brand-300 transition-colors" />
                  </div>
                </div>
              ))}
            </div>

            {/* AI Stats Overview */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6 mt-8">
              <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-3">
                <Brain className="w-6 h-6 text-brand-600" />
                AI Analytics Overview
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-brand-600 mb-2">{aiFeatures.length}</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">AI Tools Available</div>
            </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-600 mb-2">24/7</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Real-time Analysis</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-brand-600 mb-2">95%</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Accuracy Rate</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-brand-600 mb-2">100%</div>
                  <div className="text-sm text-slate-600 dark:text-slate-400">Data Privacy</div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white dark:bg-dark-surface rounded-xl p-6 mt-8">
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4">
                Quick Actions
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  onClick={() => setActiveFeature('salary-optimization')}
                  className="bg-white dark:bg-slate-700 rounded-lg p-4 text-left hover:shadow-sm transition-all duration-300"
                >
                  <TrendingUp className="w-6 h-6 text-green-600 mb-2" />
                  <h4 className="font-semibold text-slate-800 dark:text-white">Optimize Salaries</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Get AI recommendations for salary adjustments</p>
                </button>
                <button
                  onClick={() => setActiveFeature('performance-prediction')}
                  className="bg-white dark:bg-slate-700 rounded-lg p-4 text-left hover:shadow-sm transition-all duration-300"
                >
                  <Target className="w-6 h-6 text-brand-600 mb-2" />
                  <h4 className="font-semibold text-slate-800 dark:text-white">Predict Performance</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Forecast employee performance trends</p>
                </button>
                <button
                  onClick={() => setActiveFeature('smart-scheduling')}
                  className="bg-white dark:bg-slate-700 rounded-lg p-4 text-left hover:shadow-sm transition-all duration-300"
                >
                  <Clock className="w-6 h-6 text-brand-600 mb-2" />
                  <h4 className="font-semibold text-slate-800 dark:text-white">Smart Scheduling</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Generate optimal shift schedules</p>
                </button>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-canvas">
      {/* Navigation Header */}
      {activeFeature !== 'dashboard' && (
        <div className="bg-white dark:bg-slate-800 shadow-sm border-b border-slate-200 dark:border-slate-700">
          <div className="max-w-6xl mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setActiveFeature('dashboard')}
                  className="flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 transition-colors duration-300"
                >
                  <Brain className="w-5 h-5" />
                  <span className="font-medium">AI Dashboard</span>
                </button>
                <span className="text-slate-400">/</span>
                <span className="font-semibold text-slate-800 dark:text-white">
                  {aiFeatures.find(f => f.id === activeFeature)?.title}
                </span>
              </div>
              <button
                onClick={() => setActiveFeature('dashboard')}
                className="bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-lg transition-colors duration-300"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      {renderActiveFeature()}
    </div>
  );
};

export default AIDashboard; 