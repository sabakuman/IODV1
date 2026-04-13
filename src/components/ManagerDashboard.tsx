import { useState, useEffect } from "react";
import { 
  Users, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  ArrowUpRight, 
  Calendar,
  MessageSquare,
  ChevronRight,
  TrendingUp,
  FileText,
  ClipboardList
} from "lucide-react";
import { motion } from "motion/react";
import socket from "../lib/socket";
import { Link } from "react-router-dom";
import { cn } from "../lib/utils";

type Summary = {
  total: number;
  completed: number;
  pendingReview: number;
  overdue: number;
  completedLastMonth: number;
};

export default function ManagerDashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [recentTasks, setRecentTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [summaryRes, settingsRes, tasksRes] = await Promise.all([
        fetch("/api/reports/summary"),
        fetch("/api/settings"),
        fetch("/api/tasks?role=manager")
      ]);
      
      const summaryData = await summaryRes.json();
      const settingsData = await settingsRes.json();
      const tasksData = await tasksRes.json();

      setSummary(summaryData);
      setWelcomeMessage(settingsData.welcome_message || "");
      setRecentTasks(tasksData.slice(0, 5));
    } catch (err) {
      console.error("Failed to fetch dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    socket.on("task_updated", fetchData);
    socket.on("settings_updated", fetchData);
    return () => {
      socket.off("task_updated", fetchData);
      socket.off("settings_updated", fetchData);
    };
  }, []);

  if (loading) return <div className="flex items-center justify-center h-full"><TrendingUp className="animate-pulse text-indigo-600" size={48} /></div>;

  const kpis = [
    { label: "Total Tasks", value: summary?.total || 0, icon: ClipboardList, color: "bg-blue-500" },
    { label: "Completed", value: summary?.completed || 0, icon: CheckCircle2, color: "bg-emerald-500" },
    { label: "Pending Review", value: summary?.pendingReview || 0, icon: Clock, color: "bg-amber-500" },
    { label: "Overdue", value: summary?.overdue || 0, icon: AlertCircle, color: "bg-rose-500" },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Welcome Message Section */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-indigo-600 rounded-3xl p-8 text-white shadow-xl shadow-indigo-200 relative overflow-hidden"
      >
        <div className="relative z-10">
          <h1 className="text-3xl font-bold mb-2">Manager Overview</h1>
          <p className="text-indigo-100 text-lg max-w-2xl">{welcomeMessage}</p>
        </div>
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl"></div>
      </motion.div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={cn("p-3 rounded-xl text-white", kpi.color)}>
                <kpi.icon size={24} />
              </div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Live</span>
            </div>
            <h3 className="text-slate-500 font-medium mb-1">{kpi.label}</h3>
            <p className="text-3xl font-bold text-slate-900">{kpi.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Tasks */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-800">Recent Activity</h2>
            <Link to="/tasks" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
              View All <ChevronRight size={16} />
            </Link>
          </div>
          
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            {recentTasks.length > 0 ? (
              <div className="divide-y divide-slate-50">
                {recentTasks.map((task) => (
                  <Link 
                    key={task.id} 
                    to={`/tasks/${task.id}`}
                    className="flex items-center gap-4 p-5 hover:bg-slate-50 transition-colors group"
                  >
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
                      task.status === 'Closed' ? "bg-emerald-50 text-emerald-600" :
                      task.status === 'Pending Review' ? "bg-amber-50 text-amber-600" :
                      "bg-blue-50 text-blue-600"
                    )}>
                      <FileText size={24} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-slate-400 uppercase">{task.reference}</span>
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase",
                          task.priority === 'High' ? "bg-rose-100 text-rose-600" :
                          task.priority === 'Medium' ? "bg-amber-100 text-amber-600" :
                          "bg-blue-100 text-blue-600"
                        )}>
                          {task.priority}
                        </span>
                      </div>
                      <h4 className="font-semibold text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
                        {task.topic}
                      </h4>
                      <p className="text-sm text-slate-500 truncate">{task.summary}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-slate-900">{task.responsibility_name}</p>
                      <p className="text-xs text-slate-400">{task.status}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center text-slate-400">
                No recent tasks found.
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions / Stats */}
        <div className="space-y-6">
          <h2 className="text-xl font-bold text-slate-800">Operational Health</h2>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-600">Completion Rate</span>
                <span className="text-sm font-bold text-indigo-600">
                  {summary?.total ? Math.round((summary.completed / summary.total) * 100) : 0}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-indigo-600 rounded-full transition-all duration-1000" 
                  style={{ width: `${summary?.total ? (summary.completed / summary.total) * 100 : 0}%` }}
                ></div>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-50">
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Monthly Performance</h4>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                  <TrendingUp size={24} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">{summary?.completedLastMonth || 0}</p>
                  <p className="text-xs text-slate-500">Tasks closed this month</p>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-50">
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Quick Links</h4>
              <div className="grid grid-cols-2 gap-3">
                <Link to="/tasks?status=Pending Review" className="p-3 bg-slate-50 rounded-xl text-center hover:bg-indigo-50 hover:text-indigo-600 transition-all group">
                  <p className="text-lg font-bold">{summary?.pendingReview || 0}</p>
                  <p className="text-[10px] font-bold uppercase text-slate-400 group-hover:text-indigo-400">Reviews</p>
                </Link>
                <Link to="/tasks?overdue=true" className="p-3 bg-slate-50 rounded-xl text-center hover:bg-rose-50 hover:text-rose-600 transition-all group">
                  <p className="text-lg font-bold">{summary?.overdue || 0}</p>
                  <p className="text-[10px] font-bold uppercase text-slate-400 group-hover:text-rose-400">Overdue</p>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
