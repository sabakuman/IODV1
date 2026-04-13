import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { 
  Archive as ArchiveIcon, 
  Search, 
  Filter, 
  Download, 
  Clock, 
  ChevronRight,
  RefreshCw,
  Trash2,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { User } from "../App";
import { cn } from "../lib/utils";
import socket from "../lib/socket";

export default function Archive({ user }: { user: User }) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [confirmModal, setConfirmModal] = useState<{ id: number, topic: string } | null>(null);

  const fetchArchivedTasks = async () => {
    try {
      const res = await fetch(`/api/tasks?role=${user.role}&userId=${user.id}&archived=true`);
      const data = await res.json();
      setTasks(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArchivedTasks();
    socket.on("task_updated", fetchArchivedTasks);
    return () => {
      socket.off("task_updated", fetchArchivedTasks);
    };
  }, []);

  const handleUnarchive = async (taskId: number) => {
    try {
      await fetch(`/api/tasks/${taskId}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user.id, archive: false }),
      });
      fetchArchivedTasks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePermanent = async (taskId: number) => {
    try {
      await fetch(`/api/tasks/${taskId}?user_id=${user.id}`, {
        method: "DELETE",
      });
      setConfirmModal(null);
      fetchArchivedTasks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleExport = () => {
    window.open(`/api/export-tasks?role=${user.role}&userId=${user.id}&archived=true`, '_blank');
  };

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.topic.toLowerCase().includes(search.toLowerCase()) || 
                         task.reference.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "All" || task.priority === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            <ArchiveIcon className="text-indigo-600" />
            Task Archive
          </h1>
          <p className="text-slate-500 mt-1">View and manage archived tasks.</p>
        </div>
        <button 
          onClick={handleExport}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-emerald-100"
        >
          <Download size={18} />
          Export to Excel
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input 
            type="text"
            placeholder="Search archived tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-sm"
          />
        </div>
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-4 py-2 shadow-sm">
          <Filter size={18} className="text-slate-400" />
          <select 
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="bg-transparent outline-none text-sm font-bold text-slate-600 cursor-pointer"
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="py-20 text-center">
            <div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-slate-500 font-medium">Loading archive...</p>
          </div>
        ) : filteredTasks.length > 0 ? (
          filteredTasks.map((task) => (
            <motion.div 
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              key={task.id}
              className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all group"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 shrink-0">
                    <ArchiveIcon size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{task.reference}</span>
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase",
                        task.priority === 'High' ? "bg-rose-100 text-rose-600" :
                        task.priority === 'Medium' ? "bg-amber-100 text-amber-600" :
                        "bg-blue-100 text-blue-600"
                      )}>
                        {task.priority}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{task.topic}</h3>
                    <div className="flex items-center gap-4 mt-2">
                      <p className="text-xs text-slate-500 flex items-center gap-1">
                        <Clock size={12} />
                        Archived on {new Date(task.archived_at).toLocaleDateString()}
                      </p>
                      <p className="text-xs text-slate-500">
                        Responsibility: <span className="font-bold text-slate-700">{task.responsibility_name}</span>
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => handleUnarchive(task.id)}
                    className="p-2.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-xl transition-all"
                    title="Restore Task"
                  >
                    <RefreshCw size={20} />
                  </button>
                  <button 
                    onClick={() => setConfirmModal({ id: task.id, topic: task.topic })}
                    className="p-2.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl transition-all"
                    title="Delete Permanently"
                  >
                    <Trash2 size={20} />
                  </button>
                  <Link 
                    to={`/tasks/${task.id}`}
                    className="p-2.5 bg-slate-50 text-slate-400 hover:text-slate-900 rounded-xl transition-all"
                  >
                    <ChevronRight size={20} />
                  </Link>
                </div>
              </div>
            </motion.div>
          ))
        ) : (
          <div className="py-20 text-center bg-white rounded-3xl border border-dashed border-slate-200">
            <ArchiveIcon size={48} className="mx-auto text-slate-200 mb-4" />
            <h3 className="text-lg font-bold text-slate-900">No archived tasks</h3>
            <p className="text-slate-500">Tasks you archive will appear here.</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {confirmModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl"
            >
              <div className="p-8 space-y-4">
                <div className="flex items-center gap-3 text-rose-600">
                  <div className="p-2 bg-rose-50 rounded-xl">
                    <AlertCircle size={24} />
                  </div>
                  <h3 className="text-xl font-bold">Delete Permanently</h3>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Are you sure you want to permanently delete <span className="font-bold text-slate-900">"{confirmModal.topic}"</span>? This action cannot be undone.
                </p>
                <div className="flex justify-end gap-3 pt-4">
                  <button 
                    onClick={() => setConfirmModal(null)}
                    className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={() => handleDeletePermanent(confirmModal.id)}
                    className="px-6 py-2.5 bg-rose-600 text-white rounded-xl hover:bg-rose-700 transition-all shadow-lg shadow-rose-100 font-bold text-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
