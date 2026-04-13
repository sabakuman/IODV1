import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { 
  ArrowLeft, 
  Save, 
  User as UserIcon, 
  Calendar, 
  Tag, 
  FileText,
  AlertCircle,
  Hash,
  Globe,
  Loader2,
  Upload,
  FileCheck
} from "lucide-react";
import { motion } from "motion/react";
import { User } from "../App";
import { cn } from "../lib/utils";

export default function CreateTask({ user }: { user: User }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState({
    reference: `REF-${Date.now().toString().slice(-6)}`,
    file_entity: "",
    source: "",
    topic: "",
    summary: "",
    responsibility_id: user.id,
    deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    priority: "Medium"
  });

  const [uploadData, setUploadData] = useState({
    file: null as File | null,
    type: "Submitted Work" as "Proof" | "Submitted Work",
    description: ""
  });

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/users")
      .then(res => res.json())
      .then(data => setUsers(data));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!uploadData.file) {
      setError("At least one upload is required to create a task.");
      return;
    }

    setLoading(true);

    const data = new FormData();
    Object.entries(formData).forEach(([key, value]) => data.append(key, value.toString()));
    data.append("file", uploadData.file);
    data.append("upload_type", uploadData.type);
    data.append("upload_description", uploadData.description);
    data.append("user_id", user.id.toString());

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        body: data,
      });

      if (res.ok) {
        const newTask = await res.json();
        navigate(`/tasks/${newTask.id}`);
      } else {
        const errData = await res.json();
        setError(errData.error || "Failed to create task.");
      }
    } catch (err) {
      console.error("Failed to create task", err);
      setError("An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-white rounded-xl transition-all border border-transparent hover:border-slate-200">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Create New Task</h1>
            <p className="text-slate-500">Initialize a new workflow item with required documentation.</p>
          </div>
        </div>
        {error && (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="px-4 py-2 bg-rose-50 text-rose-600 rounded-xl text-xs font-bold border border-rose-100 flex items-center gap-2"
          >
            <AlertCircle size={14} />
            {error}
          </motion.div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Basic Info */}
          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8 space-y-6">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Basic Information</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <Hash size={16} className="text-slate-400" /> Reference
                </label>
                <input 
                  type="text" 
                  value={formData.reference}
                  onChange={(e) => setFormData({...formData, reference: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-mono text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <Tag size={16} className="text-slate-400" /> File / Entity
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. ILO, OECD, Project Alpha"
                  value={formData.file_entity}
                  onChange={(e) => setFormData({...formData, file_entity: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <Globe size={16} className="text-slate-400" /> Source
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. Internal Memo, External Request"
                  value={formData.source}
                  onChange={(e) => setFormData({...formData, source: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  required
                />
              </div>
            </div>
          </section>

          {/* Workflow Info */}
          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8 space-y-6">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Workflow Details</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <UserIcon size={16} className="text-slate-400" /> Responsibility
                </label>
                <select 
                  value={formData.responsibility_id}
                  onChange={(e) => setFormData({...formData, responsibility_id: Number(e.target.value)})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none"
                  required
                >
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <Calendar size={16} className="text-slate-400" /> Deadline
                </label>
                <input 
                  type="date" 
                  value={formData.deadline}
                  onChange={(e) => setFormData({...formData, deadline: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <AlertCircle size={16} className="text-slate-400" /> Priority
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["Low", "Medium", "High"].map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setFormData({...formData, priority: p})}
                      className={cn(
                        "py-2 rounded-xl text-xs font-bold transition-all border",
                        formData.priority === p 
                          ? (p === 'High' ? "bg-rose-600 border-rose-600 text-white shadow-lg shadow-rose-100" : 
                             p === 'Medium' ? "bg-amber-500 border-amber-500 text-white shadow-lg shadow-amber-100" : 
                             "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-100")
                          : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Content Section */}
        <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8 space-y-6">
          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Content & Summary</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                <FileText size={16} className="text-slate-400" /> Topic
              </label>
              <input 
                type="text" 
                placeholder="Brief title of the task"
                value={formData.topic}
                onChange={(e) => setFormData({...formData, topic: e.target.value})}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                <FileText size={16} className="text-slate-400" /> Summary
              </label>
              <textarea 
                rows={4}
                placeholder="Detailed description of the task and requirements..."
                value={formData.summary}
                onChange={(e) => setFormData({...formData, summary: e.target.value})}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none"
                required
              />
            </div>
          </div>
        </section>

        {/* Initial Upload Section */}
        <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Initial Upload (Required)</h3>
            <span className="px-2 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-bold uppercase rounded-md">Required for Creation</span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Upload Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    type="button"
                    onClick={() => setUploadData({...uploadData, type: "Submitted Work"})}
                    className={cn(
                      "px-4 py-2 rounded-xl text-sm font-bold border transition-all",
                      uploadData.type === "Submitted Work" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    Submitted Work
                  </button>
                  <button 
                    type="button"
                    onClick={() => setUploadData({...uploadData, type: "Proof"})}
                    className={cn(
                      "px-4 py-2 rounded-xl text-sm font-bold border transition-all",
                      uploadData.type === "Proof" ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    Proof
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Upload Description</label>
                <textarea 
                  rows={3}
                  placeholder="Describe this initial upload..."
                  value={uploadData.description}
                  onChange={(e) => setUploadData({...uploadData, description: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-sm"
                  required
                />
              </div>
            </div>

            <div 
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-3xl p-8 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-3",
                uploadData.file ? "border-emerald-400 bg-emerald-50/30" : "border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50"
              )}
            >
              {uploadData.file ? (
                <>
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center">
                    <FileCheck size={32} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{uploadData.file.name}</p>
                    <p className="text-xs text-slate-500">{(uploadData.file.size / 1024 / 1024).toFixed(2)} MB • Click to change</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center">
                    <Upload size={32} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-600">Click to select required file</p>
                    <p className="text-xs text-slate-400">PDF, DOCX, JPG, PNG supported</p>
                  </div>
                </>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={(e) => setUploadData({...uploadData, file: e.target.files?.[0] || null})} 
                className="hidden" 
              />
            </div>
          </div>
        </section>

        <div className="flex items-center justify-end gap-4">
          <button 
            type="button" 
            onClick={() => navigate(-1)}
            className="px-6 py-3 text-slate-500 font-bold hover:text-slate-700 transition-all"
          >
            Cancel
          </button>
          <button 
            type="submit" 
            disabled={loading}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-2xl font-bold shadow-xl shadow-indigo-100 transition-all active:scale-95 disabled:opacity-50"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
            <span>Create Task</span>
          </button>
        </div>
      </form>
    </div>
  );
}
