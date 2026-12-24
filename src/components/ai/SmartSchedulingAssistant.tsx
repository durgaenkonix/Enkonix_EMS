import React, { useState, useEffect } from 'react';
import { generateSmartSchedule } from '../../lib/aiUtils';
import { getDocs, collection } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Calendar, Clock, Users, Target, Brain, AlertTriangle, CheckCircle, BarChart3, Zap, MapPin, Sunrise, Sun, Sunset } from 'lucide-react';
import toast from 'react-hot-toast';
import AgenticInsightsPanel from './AgenticInsightsPanel';

interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
}

const SmartSchedulingAssistant: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [schedule, setSchedule] = useState<{
    recommendedShifts: Record<string, string>;
    coverageAnalysis: Record<string, number>;
    recommendations: string[];
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    fetchEmployees();
    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    setSelectedDate(today);
  }, []);

  const fetchEmployees = async () => {
    try {
      const snapshot = await getDocs(collection(db, 'employees'));
      const employeesList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Employee));
      setEmployees(employeesList);
      
      // Extract unique departments
      const deptList = [...new Set(employeesList.map(emp => emp.department))];
      setDepartments(deptList);
      if (deptList.length > 0) {
        setSelectedDepartment(deptList[0]);
      }
    } catch (error) {
      console.error('Error fetching employees:', error);
      toast.error('Failed to fetch employees');
    }
  };

  const handleGenerateSchedule = async () => {
    if (!selectedDepartment || !selectedDate) {
      toast.error('Please select department and date');
      return;
    }

    setIsGenerating(true);
    try {
      const result = await generateSmartSchedule(selectedDepartment, selectedDate);
      setSchedule(result);
      toast.success('Smart schedule generated!');
    } catch (error) {
      console.error('Error generating schedule:', error);
      toast.error('Failed to generate smart schedule');
    } finally {
      setIsGenerating(false);
    }
  };

  const getShiftColor = (shift: string) => {
    switch (shift) {
      case 'Morning':
        return 'text-brand-600 bg-brand-50 dark:bg-brand-900/20';
      case 'Afternoon':
        return 'text-green-600 bg-green-50 dark:bg-green-900/20';
      case 'Evening':
        return 'text-brand-600 bg-brand-50 dark:bg-brand-900/20';
      default:
        return 'text-slate-600 bg-slate-50 dark:bg-slate-900/20';
    }
  };

  const getShiftIcon = (shift: string) => {
    switch (shift) {
      case 'Morning':
        return <Sunrise className="w-4 h-4" />;
      case 'Afternoon':
        return <Sun className="w-4 h-4" />;
      case 'Evening':
        return <Sunset className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getCoverageStatus = (count: number) => {
    if (count === 0) return { status: 'No Coverage', color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20' };
    if (count === 1) return { status: 'Minimal Coverage', color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' };
    if (count >= 2) return { status: 'Good Coverage', color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' };
    return { status: 'Adequate Coverage', color: 'text-brand-600', bg: 'bg-brand-50 dark:bg-brand-900/20' };
  };

  const departmentEmployees = employees.filter(emp => emp.department === selectedDepartment);

  return (
    <div className="max-w-6xl mx-auto p-6 bg-slate-50 dark:bg-slate-900/50 dark:from-slate-900 dark:to-slate-800 min-h-screen">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6 mb-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-white dark:bg-dark-surface rounded-lg">
            <Calendar className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
              AI Smart Scheduling Assistant
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Generate intelligent shift schedules based on employee performance and availability
            </p>
          </div>
        </div>

        {/* Department and Date Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Select Department
            </label>
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white"
            >
              <option value="">Choose department...</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Select Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white"
            />
          </div>
        </div>

        {/* Department Info */}
        {selectedDepartment && (
          <div className="bg-brand-50 dark:bg-brand-900/20 rounded-lg p-4 mb-6">
            <div className="flex items-center gap-3 mb-2">
              <Users className="w-5 h-5 text-brand-600" />
              <h3 className="font-semibold text-slate-800 dark:text-white">{selectedDepartment}</h3>
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-sm">
              {departmentEmployees.length === 0
                ? 'There are no employees in this department yet. Add employees in Manage Employees to generate schedules.'
                : `${departmentEmployees.length} employees available for scheduling`}
            </p>
          </div>
        )}

        {/* Generate Button */}
        <button
          onClick={handleGenerateSchedule}
          disabled={!selectedDepartment || !selectedDate || isGenerating}
          className={`w-full py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2 ${
            !selectedDepartment || !selectedDate || isGenerating
              ? 'bg-slate-400 text-slate-600 cursor-not-allowed'
              : 'bg-brand-600 dark:bg-brand-700 hover:bg-brand-700 dark:hover:bg-brand-600 text-white shadow-sm hover:shadow-xs transform '
          }`}
        >
          {isGenerating ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              Generating Schedule...
            </>
          ) : (
            <>
              <Brain className="w-5 h-5" />
              Generate Smart Schedule
            </>
          )}
        </button>
      </div>

      {/* Schedule Results */}
      {schedule && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6">
          <div className="flex items-center gap-3 mb-6">
            <Target className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">
              Smart Schedule for {selectedDepartment} - {new Date(selectedDate).toLocaleDateString()}
            </h2>
          </div>

          {/* Coverage Analysis */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {Object.entries(schedule.coverageAnalysis).map(([shift, count]) => {
              const coverage = getCoverageStatus(count);
              return (
                <div key={shift} className={`rounded-lg p-4 ${coverage.bg}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="w-5 h-5" />
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">{shift} Shift</span>
                  </div>
                  <p className="text-2xl font-bold text-slate-800 dark:text-white mb-1">
                    {count} {count === 1 ? 'employee' : 'employees'}
                  </p>
                  <p className={`text-sm font-medium ${coverage.color}`}>
                    {coverage.status}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Recommended Shifts */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-brand-600" />
              Recommended Shift Assignments
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(schedule.recommendedShifts).map(([employee, shift]) => (
                <div key={employee} className={`rounded-lg p-4 ${getShiftColor(shift)}`}>
                  <div className="flex items-center gap-2 mb-2">
                    {getShiftIcon(shift)}
                    <span className="font-medium text-slate-800 dark:text-white">{shift}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{employee}</p>
                </div>
              ))}
            </div>
          </div>

          {/* AI Recommendations */}
          <div className="bg-white dark:bg-dark-surface rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Brain className="w-5 h-5 text-green-600" />
              AI Scheduling Recommendations
            </h3>
            <div className="space-y-3">
              {schedule.recommendations.map((recommendation, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm">
                  <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                  <p className="text-slate-700 dark:text-slate-300">{recommendation}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Schedule Summary */}
          <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">
              Schedule Summary
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total Employees Scheduled</p>
                <p className="text-2xl font-bold text-slate-800 dark:text-white">
                  {Object.keys(schedule.recommendedShifts).length}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Coverage Quality</p>
                <p className="text-2xl font-bold text-slate-800 dark:text-white">
                  {Object.values(schedule.coverageAnalysis).every(count => count > 0) ? 'Good' : 'Needs Improvement'}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Date</p>
                <p className="text-lg font-semibold text-slate-800 dark:text-white">
                  {new Date(selectedDate).toLocaleDateString('en-US', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Department</p>
                <p className="text-lg font-semibold text-slate-800 dark:text-white">
                  {selectedDepartment}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4">
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Calendar className="w-5 h-5" />
              Apply Schedule
            </button>
            <button className="flex-1 bg-brand-600 hover:bg-brand-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Generate Report
            </button>
            <button className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2">
              <Users className="w-5 h-5" />
              Notify Employees
            </button>
          </div>
        </div>
      )}

      {/* Department Employee List */}
      {selectedDepartment && !schedule && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs p-6">
          <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-600" />
            Available Employees in {selectedDepartment}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departmentEmployees.map((emp) => (
              <div key={emp.id} className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900 rounded-full flex items-center justify-center">
                    <span className="text-brand-600 dark:text-brand-400 font-semibold">
                      {emp.name.charAt(0)}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-slate-800 dark:text-white">{emp.name}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{emp.email}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <AgenticInsightsPanel feature="smart-scheduling" department={selectedDepartment} metrics={schedule} />
        </div>
      )}
    </div>
  );
};

export default SmartSchedulingAssistant; 