import { useState, useEffect } from "react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend,
  PieChart,
  Pie,
  Cell
} from "recharts";
import { 
  BarChart3, 
  Users, 
  Calendar, 
  Download, 
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { motion } from "motion/react";
import { User } from "../App";
import { cn } from "../lib/utils";

export default function Reports({ user }: { user: User }) {
  const [staffData, setStaffData] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [staffRes, summaryRes] = await Promise.all([
          fetch("/api/reports/staff"),
          fetch("/api/reports/summary")
        ]);
        setStaffData(await staffRes.json());
        setSummary(await summaryRes.json());
      } catch (err) {
        console.error("Failed to fetch reports", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="flex items-center justify-center h-full"><BarChart3 className="animate-pulse text-indigo-600" size={48} /></div>;

  const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444'];
  const pieData = [
    { name: 'In Progress', value: (summary?.total || 0) - (summary?.completed || 0) - (summary?.pendingReview || 0) },
    { name: 'Completed', value: summary?.completed || 0 },
    { name: 'Pending Review', value: summary?.pendingReview || 0 },
    { name: 'Overdue', value: summary?.overdue || 0 },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Performance Analytics</h1>
          <p className="text-slate-500">Comprehensive overview of task volume and completion trends.</p>
        </div>
        <button className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-sm">
          <Download size={18} />
          Export All Data
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
            <TrendingUp size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Efficiency</p>
            <p className="text-2xl font-bold text-slate-900">
              {summary?.total ? Math.round((summary.completed / summary.total) * 100) : 0}%
            </p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Throughput</p>
            <p className="text-2xl font-bold text-slate-900">{summary?.completedLastMonth || 0}</p>
            <p className="text-[10px] text-slate-400">Tasks closed this month</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center">
            <AlertCircle size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Risk Factor</p>
            <p className="text-2xl font-bold text-slate-900">{summary?.overdue || 0}</p>
            <p className="text-[10px] text-slate-400">Active overdue items</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Staff Performance Chart */}
        <section className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-6">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users size={20} className="text-indigo-600" />
            Staff Performance Breakdown
          </h3>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={staffData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  cursor={{ fill: '#f8fafc' }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                <Bar dataKey="closed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending Review" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="overdue" name="Overdue" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Task Distribution Pie */}
        <section className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-6">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 size={20} className="text-indigo-600" />
            Task Status Distribution
          </h3>
          <div className="h-[400px] w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={120}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Detailed Table */}
      <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-50">
          <h3 className="text-lg font-bold text-slate-900">Monthly Staff Report</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Staff Member</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Total Assigned</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Completed</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Pending Review</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Overdue</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Success Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {staffData.map((staff) => (
                <tr key={staff.name} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-8 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs font-bold">
                        {staff.name.split(' ').map((n: string) => n[0]).join('')}
                      </div>
                      <span className="font-bold text-slate-900">{staff.name}</span>
                    </div>
                  </td>
                  <td className="px-8 py-4 text-center font-medium text-slate-600">{staff.total}</td>
                  <td className="px-8 py-4 text-center">
                    <span className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-lg font-bold text-xs">{staff.closed}</span>
                  </td>
                  <td className="px-8 py-4 text-center">
                    <span className="px-3 py-1 bg-amber-50 text-amber-600 rounded-lg font-bold text-xs">{staff.pending}</span>
                  </td>
                  <td className="px-8 py-4 text-center">
                    <span className={cn(
                      "px-3 py-1 rounded-lg font-bold text-xs",
                      staff.overdue > 0 ? "bg-rose-50 text-rose-600" : "bg-slate-50 text-slate-400"
                    )}>
                      {staff.overdue}
                    </span>
                  </td>
                  <td className="px-8 py-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-indigo-600 rounded-full" 
                          style={{ width: `${staff.total ? Math.round((staff.closed / staff.total) * 100) : 0}%` }}
                        ></div>
                      </div>
                      <span className="text-xs font-bold text-slate-900">
                        {staff.total ? Math.round((staff.closed / staff.total) * 100) : 0}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
