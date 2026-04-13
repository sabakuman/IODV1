import { useState, useEffect } from "react";
import { 
  Search, 
  Filter, 
  ChevronRight, 
  MoreVertical, 
  FileText, 
  Clock, 
  User as UserIcon,
  AlertCircle,
  CheckCircle2,
  ArrowUpDown,
  ClipboardList as ClipboardListIcon
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import socket from "../lib/socket";
import { cn } from "../lib/utils";
import { User } from "../App";

export default function TaskList({ user }: { user: User }) {
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const res = await fetch(`/api/tasks?role=${user.role}&userId=${user.id}`);
      const data = await res.json();
      setTasks(data);
    } catch (err) {
      console.error("Failed to fetch tasks", err);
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

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = 
      task.topic.toLowerCase().includes(search.toLowerCase()) || 
      task.reference.toLowerCase().includes(search.toLowerCase()) ||
      task.responsibility_name?.toLowerCase().includes(search.toLowerCase());
    
    const matchesStatus = statusFilter === "All" || task.status === statusFilter;
    const matchesPriority = priorityFilter === "All" || task.priority === priorityFilter;
    
    // Special filter for overdue from query params
    const isOverdue = searchParams.get("overdue") === "true";
    if (isOverdue) {
      const overdue = new Date(task.deadline) < new Date() && task.status !== 'Closed';
      return matchesSearch && matchesStatus && matchesPriority && overdue;
    }

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const statuses = ["All", "Draft", "In Progress", "Pending Review", "Returned for Revision", "Approved", "Closed"];
  const priorities = ["All", "High", "Medium", "Low"];

  if (loading) return <div className="flex items-center justify-center h-full"><Clock className="animate-spin text-indigo-600" size={48} /></div>;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-slate-900">Task Management</h1>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Search tasks..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none w-full md:w-64 transition-all"
            />
          </div>
          <Link to="/tasks/new" className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl font-bold shadow-sm transition-all">
            New Task
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-400 uppercase tracking-wider">
          <Filter size={16} />
          <span>Filters:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {statuses.map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                statusFilter === s ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "bg-slate-50 text-slate-500 hover:bg-slate-100"
              )}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="h-6 w-px bg-slate-100 hidden md:block"></div>
        <div className="flex gap-2">
          {priorities.map(p => (
            <button
              key={p}
              onClick={() => setPriorityFilter(p)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                priorityFilter === p ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-500 hover:bg-slate-100"
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Task Table/List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Reference</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Task Details</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Assignee</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Deadline</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Priority</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Status</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              <AnimatePresence mode="popLayout">
                {filteredTasks.map((task) => (
                  <motion.tr 
                    key={task.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="hover:bg-slate-50/50 transition-colors group cursor-pointer"
                    onClick={() => navigate(`/tasks/${task.id}`)}
                  >
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs font-bold text-slate-400">{task.reference}</span>
                    </td>
                    <td className="px-6 py-4 max-w-xs">
                      <h4 className="font-bold text-slate-900 truncate group-hover:text-indigo-600 transition-colors">{task.topic}</h4>
                      <p className="text-xs text-slate-500 truncate mt-1">{task.summary}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center text-[10px] font-bold">
                          {task.responsibility_name?.split(' ').map((n: string) => n[0]).join('')}
                        </div>
                        <span className="text-sm font-medium text-slate-700">{task.responsibility_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className={cn(
                        "flex items-center gap-1.5 text-sm font-medium",
                        new Date(task.deadline) < new Date() && task.status !== 'Closed' ? "text-rose-600" : "text-slate-600"
                      )}>
                        <Clock size={14} />
                        {new Date(task.deadline).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={cn(
                        "px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase",
                        task.priority === 'High' ? "bg-rose-100 text-rose-600" :
                        task.priority === 'Medium' ? "bg-amber-100 text-amber-600" :
                        "bg-blue-100 text-blue-600"
                      )}>
                        {task.priority}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={cn(
                        "px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase",
                        task.status === 'Closed' ? "bg-emerald-100 text-emerald-600" :
                        task.status === 'Pending Review' ? "bg-amber-100 text-amber-600" :
                        task.status === 'Returned for Revision' ? "bg-rose-100 text-rose-600" :
                        "bg-blue-100 text-blue-600"
                      )}>
                        {task.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link to={`/tasks/${task.id}`} className="p-2 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all inline-block">
                        <ChevronRight size={20} />
                      </Link>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
        {filteredTasks.length === 0 && (
          <div className="p-20 text-center">
            <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center text-slate-300 mx-auto mb-4">
              <ClipboardListIcon size={40} />
            </div>
            <h3 className="text-lg font-bold text-slate-900">No tasks found</h3>
            <p className="text-slate-500">Try adjusting your filters or search terms.</p>
          </div>
        )}
      </div>
    </div>
  );
}
