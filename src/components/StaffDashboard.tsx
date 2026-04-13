import { useState, useEffect } from "react";
import { 
  ClipboardList, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  PlusCircle,
  ChevronRight,
  FileText,
  RotateCcw
} from "lucide-react";
import { motion } from "motion/react";
import socket from "../lib/socket";
import { Link } from "react-router-dom";
import { cn } from "../lib/utils";
import { User } from "../App";

export default function StaffDashboard({ user }: { user: User }) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const res = await fetch(`/api/tasks?role=staff&userId=${user.id}`);
      const data = await res.json();
      setTasks(data);
    } catch (err) {
      console.error("Failed to fetch staff tasks", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    socket.on("task_updated", fetchData);
    return () => {
      socket.off("task_updated", fetchData);
    };
  }, []);

  if (loading) return <div className="flex items-center justify-center h-full"><Clock className="animate-spin text-indigo-600" size={48} /></div>;

  const stats = {
    assigned: tasks.length,
    inProgress: tasks.filter(t => t.status === 'In Progress').length,
    pendingReview: tasks.filter(t => t.status === 'Pending Review').length,
    closed: tasks.filter(t => t.status === 'Closed').length,
    returned: tasks.filter(t => t.status === 'Returned for Revision').length,
  };

  const kpis = [
    { label: "Assigned", value: stats.assigned, icon: ClipboardList, color: "bg-blue-500" },
    { label: "In Progress", value: stats.inProgress, icon: Clock, color: "bg-indigo-500" },
    { label: "Pending Review", value: stats.pendingReview, icon: CheckCircle2, color: "bg-amber-500" },
    { label: "Closed", value: stats.closed, icon: FileText, color: "bg-emerald-500" },
  ];

  const urgentTasks = tasks
    .filter(t => t.status !== 'Closed' && t.deadline)
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
    .slice(0, 3);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Welcome back, {user.name}</h1>
          <p className="text-slate-500">Here's what's on your plate today.</p>
        </div>
        <Link to="/tasks/new" className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-indigo-200 transition-all active:scale-95">
          <PlusCircle size={20} />
          <span>Create New Task</span>
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100"
          >
            <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center text-white mb-4 shadow-lg", kpi.color)}>
              <kpi.icon size={24} />
            </div>
            <p className="text-slate-500 font-medium text-sm">{kpi.label}</p>
            <p className="text-3xl font-bold text-slate-900">{kpi.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Urgent Tasks */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <AlertCircle className="text-rose-500" size={20} />
              Upcoming Deadlines
            </h2>
          </div>
          <div className="space-y-3">
            {urgentTasks.length > 0 ? urgentTasks.map((task) => (
              <Link 
                key={task.id} 
                to={`/tasks/${task.id}`}
                className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-slate-100 hover:border-indigo-200 hover:shadow-md transition-all group"
              >
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-slate-900 truncate group-hover:text-indigo-600 transition-colors">{task.topic}</h4>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs font-bold text-slate-400 uppercase">{task.reference}</span>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock size={12} />
                      {new Date(task.deadline).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className={cn(
                  "px-3 py-1 rounded-lg text-xs font-bold uppercase",
                  new Date(task.deadline) < new Date() ? "bg-rose-100 text-rose-600" : "bg-indigo-50 text-indigo-600"
                )}>
                  {new Date(task.deadline) < new Date() ? "Overdue" : "Due Soon"}
                </div>
              </Link>
            )) : (
              <div className="p-8 bg-white rounded-2xl border border-dashed border-slate-200 text-center text-slate-400">
                No urgent tasks. Great job!
              </div>
            )}
          </div>
        </section>

        {/* Status Breakdown */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-800">Task Status</h2>
          <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-4">
            {stats.returned > 0 && (
              <Link to="/tasks?status=Returned for Revision" className="flex items-center justify-between p-4 bg-rose-50 rounded-xl border border-rose-100 group">
                <div className="flex items-center gap-3">
                  <RotateCcw className="text-rose-600" size={20} />
                  <span className="font-bold text-rose-900">Returned for Revision</span>
                </div>
                <span className="bg-rose-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold">
                  {stats.returned}
                </span>
              </Link>
            )}
            
            <div className="grid grid-cols-1 gap-3">
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                <span className="text-slate-600 font-medium">In Progress</span>
                <span className="font-bold text-slate-900">{stats.inProgress}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                <span className="text-slate-600 font-medium">Awaiting Review</span>
                <span className="font-bold text-slate-900">{stats.pendingReview}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                <span className="text-slate-600 font-medium">Completed</span>
                <span className="font-bold text-slate-900">{stats.closed}</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
