import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { 
  ArrowLeft, 
  Clock, 
  User as UserIcon, 
  FileText, 
  MessageSquare, 
  Upload, 
  Download, 
  CheckCircle2, 
  AlertCircle,
  Send,
  MoreVertical,
  History,
  FileCheck,
  ExternalLink,
  ChevronRight,
  ArrowUpRight,
  Trash2,
  Edit2,
  Save,
  X,
  Archive,
  FileDown
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import socket from "../lib/socket";
import { cn } from "../lib/utils";
import { User } from "../App";
import { generateTaskReportPDF } from "../lib/pdfGenerator";

export default function TaskDetail({ user }: { user: User }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [task, setTask] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState("");
  const [newExpertComment, setNewExpertComment] = useState("");
  const [expertName, setExpertName] = useState("");
  const [editingComment, setEditingComment] = useState<{ id: number, content: string, type: 'normal' | 'expert', expert_name?: string } | null>(null);
  const [isEditingTask, setIsEditingTask] = useState(false);
  const [editTaskData, setEditTaskData] = useState<any>(null);
  const [instructions, setInstructions] = useState("");
  const [isEditingInstructions, setIsEditingInstructions] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadType, setUploadType] = useState<"Proof" | "Submitted Work">("Submitted Work");
  const [confirmModal, setConfirmModal] = useState<{ show: boolean, title: string, message: string, onConfirm: () => void } | null>(null);
  const [uploadDescription, setUploadDescription] = useState("");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showUndersecretaryModal, setShowUndersecretaryModal] = useState(false);
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [undersecretaryDate, setUndersecretaryDate] = useState(new Date().toISOString().split('T')[0]);
  const [undersecretaryNotes, setUndersecretaryNotes] = useState("");
  const [responseNotes, setResponseNotes] = useState("");
  const [responseDate, setResponseDate] = useState(new Date().toISOString().split('T')[0]);
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const fetchData = async () => {
    try {
      const res = await fetch(`/api/tasks/${id}`);
      if (!res.ok) throw new Error("Task not found");
      const data = await res.json();
      setTask(data);
      setInstructions(data.instructions || "");
    } catch (err) {
      console.error(err);
      navigate("/tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const handleUpdate = (updatedTask: any) => {
      if (updatedTask.id === Number(id)) fetchData();
    };
    socket.on("task_updated", handleUpdate);
    return () => {
      socket.off("task_updated", handleUpdate);
    };
  }, [id]);

  const handleStatusChange = async (newStatus: string, additionalData: any = {}) => {
    setError(null);
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status: newStatus, 
          user_id: user.id,
          ...additionalData 
        }),
      });
      
      if (!res.ok) {
        const data = await res.json();
        setError(data.error);
        return;
      }
      
      fetchData();
      setShowRejectModal(false);
      setShowApproveModal(false);
      setShowUndersecretaryModal(false);
      setShowResponseModal(false);
      setRejectionReason("");
      setUndersecretaryNotes("");
      setResponseNotes("");
    } catch (err) {
      console.error("Failed to update status", err);
      setError("An unexpected error occurred.");
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) return;
    await handleStatusChange('Returned for Revision', {
      rejection_reason: rejectionReason,
      action_type: 'Reject',
      action_note: `Reason: ${rejectionReason}`
    });
  };

  const handleApprove = async (postAction: 'Share with Undersecretary Office' | 'Archive') => {
    const nextStatus = postAction === 'Archive' ? 'Closed' : 'Approved';
    const additionalData: any = {
      approval_decision: 'Approved',
      approved_by_id: user.id,
      approved_at: new Date().toISOString(),
      post_approval_action: postAction,
      action_type: 'Approve',
      action_note: `Next step: ${postAction}`
    };

    if (postAction === 'Archive') {
      additionalData.archived_at = new Date().toISOString();
    }

    await handleStatusChange(nextStatus, additionalData);
  };

  const handleSendToUndersecretary = async () => {
    // 1. Validate required field
    if (!undersecretaryDate) {
      setError("Date Sent is required.");
      return;
    }

    // 2. Log the submission in the system
    await handleStatusChange('Sent to Undersecretary Office', {
      action_type: 'sent_to_undersecretary',
      sent_to_undersecretary_date: undersecretaryDate,
      action_note: undersecretaryNotes,
      submitted_by: user.name,
      timestamp: new Date().toISOString()
    });

    // 3. Open Outlook compose window
    // Generate the Task Summary PDF (triggers download)
    generateTaskReportPDF(task);

    // Prepare Outlook compose
    const subject = encodeURIComponent(task.topic);
    
    // Find the file marked as "Submitted Work"
    const submittedWorkFile = (task?.files || []).find((f: any) => f.type === "Submitted Work");
    const submittedWorkName = submittedWorkFile ? submittedWorkFile.original_name : "Submitted Work File";
    
    const bodyContent = `${undersecretaryNotes || ""}\n\n---\nAttached Files:\n1. ${submittedWorkName}\n2. TaskReport_${task.reference}.pdf`;
    const body = encodeURIComponent(bodyContent);
    
    // mailto: triggers the default system mail client (Outlook)
    // Note: Programmatic attachments via mailto: are not supported by browsers.
    // The user will need to attach the downloaded files manually.
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
    
    setShowUndersecretaryModal(false);
  };

  const handleAddResponse = async (followUp: 'Send back to Manager' | 'Archive Directly') => {
    const nextStatus = followUp === 'Archive Directly' ? 'Closed' : 'Returned to Manager';
    const additionalData: any = {
      undersecretary_response_notes: responseNotes,
      undersecretary_response_date: responseDate,
      action_type: 'Response Received',
      action_note: `Response: ${responseNotes}. Follow-up: ${followUp}`
    };

    if (followUp === 'Archive Directly') {
      additionalData.archived_at = new Date().toISOString();
    } else {
      additionalData.returned_to_manager_at = new Date().toISOString();
    }

    await handleStatusChange(nextStatus, additionalData);
  };

  const handleUpdateInstructions = async () => {
    try {
      await fetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructions }),
      });
      setIsEditingInstructions(false);
      fetchData();
    } catch (err) {
      console.error("Failed to update instructions", err);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      await fetch(`/api/tasks/${id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user.id, content: newComment }),
      });
      setNewComment("");
      fetchData();
    } catch (err) {
      console.error("Failed to add comment", err);
    }
  };

  const handleAddExpertComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpertComment.trim() || !expertName.trim()) return;

    try {
      await fetch(`/api/tasks/${id}/expert-comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user.id, content: newExpertComment, expert_name: expertName }),
      });
      setNewExpertComment("");
      setExpertName("");
      fetchData();
    } catch (err) {
      console.error("Failed to add expert comment", err);
    }
  };

  const handleUpdateComment = async () => {
    if (!editingComment) return;
    const endpoint = editingComment.type === 'expert' ? 'expert-comments' : 'comments';
    try {
      await fetch(`/api/tasks/${id}/${endpoint}/${editingComment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          content: editingComment.content, 
          expert_name: editingComment.expert_name,
          user_id: user.id 
        }),
      });
      setEditingComment(null);
      fetchData();
    } catch (err) {
      console.error("Failed to update comment", err);
    }
  };

  const handleDeleteComment = async (commentId: number, type: 'normal' | 'expert') => {
    setConfirmModal({
      show: true,
      title: "Delete Comment",
      message: "Are you sure you want to delete this comment?",
      onConfirm: async () => {
        setError(null);
        const endpoint = type === 'expert' ? 'expert-comments' : 'comments';
        try {
          const res = await fetch(`/api/tasks/${id}/${endpoint}/${commentId}?user_id=${user.id}`, {
            method: "DELETE",
          });
          if (!res.ok) {
            const data = await res.json();
            setError(data.error || "Failed to delete comment");
            return;
          }
          fetchData();
        } catch (err) {
          console.error("Failed to delete comment", err);
          setError("An unexpected error occurred while deleting.");
        } finally {
          setConfirmModal(null);
        }
      }
    });
  };

  const handleDeleteFile = async (fileId: number) => {
    setConfirmModal({
      show: true,
      title: "Delete File",
      message: "Are you sure you want to delete this file?",
      onConfirm: async () => {
        setError(null);
        try {
          const res = await fetch(`/api/tasks/${id}/files/${fileId}?user_id=${user.id}`, {
            method: "DELETE",
          });
          if (!res.ok) {
            const data = await res.json();
            setError(data.error || "Failed to delete file");
            return;
          }
          fetchData();
        } catch (err) {
          console.error("Failed to delete file", err);
          setError("An unexpected error occurred while deleting file.");
        } finally {
          setConfirmModal(null);
        }
      }
    });
  };

  const handleDeleteTask = async () => {
    setConfirmModal({
      show: true,
      title: "Delete Task",
      message: "Are you sure you want to delete this entire task? This action cannot be undone.",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/tasks/${id}?user_id=${user.id}`, {
            method: "DELETE",
          });
          if (res.ok) navigate("/tasks");
        } catch (err) {
          console.error("Failed to delete task", err);
        } finally {
          setConfirmModal(null);
        }
      }
    });
  };

  const handleArchive = async () => {
    try {
      await fetch(`/api/tasks/${id}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user.id, archive: true }),
      });
      navigate("/tasks");
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateTask = async () => {
    setError(null);
    try {
      const { topic, reference, summary, deadline, priority } = editTaskData;
      console.log("Sending task update:", { topic, reference, summary, deadline, priority });
      const res = await fetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          topic, 
          reference, 
          summary, 
          deadline, 
          priority, 
          user_id: user.id 
        }),
      });
      
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to update task");
        return;
      }

      setIsEditingTask(false);
      fetchData();
    } catch (err) {
      console.error("Failed to update task", err);
      setError("An unexpected error occurred while saving.");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", uploadType);
    formData.append("description", uploadDescription);
    formData.append("user_id", user.id.toString());

    try {
      const res = await fetch(`/api/tasks/${id}/files`, {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        setShowUploadModal(false);
        setUploadDescription("");
        fetchData();
      }
    } catch (err) {
      console.error("Upload failed", err);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleExport = () => {
    if (!task) return;
    // Generate a simple text report for now
    const report = `
TASK REPORT: ${task.reference}
Topic: ${task.topic}
Status: ${task.status}
Priority: ${task.priority}
Deadline: ${task.deadline}
Responsibility: ${task.responsibility_name}
Summary: ${task.summary}

COMMENTS:
${(task.comments || []).map((c: any) => `[${c.created_at}] ${c.user_name}: ${c.content}`).join('\n')}

FILES:
${(task.files || []).map((f: any) => `[${f.type}] ${f.original_name}`).join('\n')}
    `;
    const blob = new Blob([report], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `TaskReport_${task.reference}.txt`;
    a.click();
  };

  const handleExportPDF = async () => {
    if (!task) return;
    setIsExporting(true);
    try {
      generateTaskReportPDF(task);
    } catch (err) {
      console.error("PDF Export failed", err);
      setError("Failed to generate PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-full"><Clock className="animate-spin text-indigo-600" size={48} /></div>;

  const isManager = user.role === "manager";
  const isAssignee = task.responsibility_id === user.id;

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/tasks" className="p-2 hover:bg-white rounded-xl transition-all border border-transparent hover:border-slate-200">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{task.reference}</span>
              <span className={cn(
                "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase",
                task.priority === 'High' ? "bg-rose-100 text-rose-600" :
                task.priority === 'Medium' ? "bg-amber-100 text-amber-600" :
                "bg-blue-100 text-blue-600"
              )}>
                {task.priority}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{task.topic}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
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
          
          {task.status === 'Closed' && (
            <button 
              onClick={handleExport}
              className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-sm"
            >
              <Download size={18} />
              Export Report
            </button>
          )}

          <button 
            onClick={handleExportPDF}
            disabled={isExporting}
            className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-sm disabled:opacity-50"
          >
            {isExporting ? <Clock className="animate-spin" size={18} /> : <FileDown size={18} className="text-indigo-600" />}
            Export PDF
          </button>
          
          {isManager && (task.status === 'Pending Review' || task.status === 'Returned to Manager') && (
            <>
              <button 
                onClick={() => setShowRejectModal(true)}
                className="bg-rose-50 text-rose-600 hover:bg-rose-100 px-4 py-2 rounded-xl text-sm font-bold transition-all"
              >
                Reject
              </button>
              <button 
                onClick={() => setShowApproveModal(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-md shadow-emerald-100"
              >
                Approve
              </button>
            </>
          )}

          {(isManager || task.created_by_id === user.id || task.responsibility_id === user.id) && (
            <div className="flex items-center gap-2 ml-2 pl-2 border-l border-slate-200">
              <button 
                onClick={() => {
                  setEditTaskData({ ...task });
                  setIsEditingTask(true);
                }}
                className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                title="Edit Task"
              >
                <Edit2 size={18} />
              </button>
              {task.status === 'Closed' && (
                <button 
                  onClick={handleArchive}
                  className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                  title="Archive Task"
                >
                  <Archive size={18} />
                </button>
              )}
              <button 
                onClick={handleDeleteTask}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                title="Delete Task"
              >
                <Trash2 size={18} />
              </button>
            </div>
          )}

          {isAssignee && task.status === 'Approved' && task.post_approval_action === 'Share with Undersecretary Office' && (
            <button 
              onClick={() => setShowUndersecretaryModal(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-md shadow-indigo-100"
            >
              Send to Undersecretary
            </button>
          )}

          {isAssignee && task.status === 'Sent to Undersecretary Office' && (
            <button 
              onClick={() => setShowResponseModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-md shadow-emerald-100"
            >
              Record Response
            </button>
          )}

          {isAssignee && (task.status === 'Draft' || task.status === 'In Progress' || task.status === 'Returned for Revision') && (
            <button 
              onClick={() => handleStatusChange('Pending Review')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-md shadow-indigo-100"
            >
              Submit for Review
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Details Card */}
          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8 space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Status</p>
                  <span className={cn(
                    "px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase",
                    task.status === 'Closed' ? "bg-emerald-100 text-emerald-600" :
                    task.status === 'Pending Review' ? "bg-amber-100 text-amber-600" :
                    "bg-blue-100 text-blue-600"
                  )}>
                    {task.status}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Deadline</p>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-slate-700">
                    <Clock size={14} className="text-slate-400" />
                    {new Date(task.deadline).toLocaleDateString()}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Assignee</p>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-slate-700">
                    <UserIcon size={14} className="text-slate-400" />
                    {task.responsibility_name}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Source</p>
                  <p className="text-sm font-bold text-slate-700">{task.source}</p>
                </div>
              </div>

              {/* Rejection Reason Display */}
              {task.rejection_reason && (task.status === 'Returned for Revision' || task.status === 'In Progress') && (
                <div className="pt-6 border-t border-slate-50">
                  <p className="text-xs font-bold text-rose-500 uppercase tracking-widest mb-3">Rejection Reason</p>
                  <div className="p-5 bg-rose-50 border border-rose-100 rounded-2xl">
                    <p className="text-sm text-rose-700 leading-relaxed whitespace-pre-wrap">{task.rejection_reason}</p>
                  </div>
                </div>
              )}

              {/* Undersecretary Response Display */}
              {task.undersecretary_response_notes && (
                <div className="pt-6 border-t border-slate-50">
                  <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-3">Undersecretary Response</p>
                  <div className="p-5 bg-emerald-50 border border-emerald-100 rounded-2xl">
                    <p className="text-sm text-emerald-800 leading-relaxed whitespace-pre-wrap">{task.undersecretary_response_notes}</p>
                    <p className="text-[10px] font-bold text-emerald-600 uppercase mt-2">Received on: {task.undersecretary_response_date}</p>
                  </div>
                </div>
              )}

              {/* Instruction Window */}
              <div className="pt-6 border-t border-slate-50">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Instruction Window</p>
                  {isManager && !isEditingInstructions && (
                    <button 
                      onClick={() => setIsEditingInstructions(true)}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                    >
                      Edit Instructions
                    </button>
                  )}
                </div>
                {isEditingInstructions ? (
                  <div className="space-y-3">
                    <textarea 
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all min-h-[120px] text-sm"
                      placeholder="Enter formal instructions for this task..."
                    />
                    <div className="flex justify-end gap-2">
                      <button 
                        onClick={() => setIsEditingInstructions(false)}
                        className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-lg transition-all"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={handleUpdateInstructions}
                        className="px-3 py-1.5 text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg transition-all"
                      >
                        Save Instructions
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 bg-indigo-50/50 border border-indigo-100 rounded-2xl">
                    {task.instructions ? (
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{task.instructions}</p>
                    ) : (
                      <p className="text-sm text-slate-400 italic">No formal instructions provided yet.</p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-50">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">File Entity</p>
                  <p className="text-sm font-bold text-slate-700">{task.file_entity}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Last Updated</p>
                  <p className="text-sm font-medium text-slate-500">{new Date(task.updated_at).toLocaleString()}</p>
                </div>
              </div>
            </div>
          </section>

          {/* Files Section */}
          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <FileText size={20} className="text-indigo-600" />
                  Uploads & Documentation
                </h3>
                {(isAssignee || isManager) && task.status !== 'Closed' && (
                  <button 
                    onClick={() => setShowUploadModal(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-xl text-sm font-bold transition-all"
                  >
                    <Upload size={18} />
                    Add Upload
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {task.files.length > 0 ? task.files.map((file: any) => (
                  <div key={file.id} className="p-5 bg-slate-50 rounded-2xl border border-slate-100 group">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        <div className={cn(
                          "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0",
                          file.type === 'Proof' ? "bg-emerald-100 text-emerald-600" : 
                          file.type === 'Submitted Work' ? "bg-blue-100 text-blue-600" :
                          "bg-slate-100 text-slate-600"
                        )}>
                          {file.type === 'Proof' ? <FileCheck size={24} /> : <FileText size={24} />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-sm font-bold text-slate-900 truncate">{file.original_name}</p>
                            <span className={cn(
                              "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase",
                              file.type === 'Proof' ? "bg-emerald-100 text-emerald-600" : 
                              file.type === 'Submitted Work' ? "bg-blue-100 text-blue-600" :
                              "bg-slate-100 text-slate-600"
                            )}>
                              {file.type}
                            </span>
                          </div>
                          {file.description && (
                            <p className="text-sm text-slate-600 mb-2 italic">"{file.description}"</p>
                          )}
                          <p className="text-[10px] font-bold text-slate-400 uppercase">
                            Uploaded by {file.uploaded_by_name} • {new Date(file.uploaded_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <a 
                          href={`/api/files/${file.filename}`} 
                          download={file.original_name}
                          className="p-2.5 bg-white text-slate-400 hover:text-indigo-600 rounded-xl border border-slate-100 shadow-sm transition-all"
                        >
                          <Download size={20} />
                        </a>
                        {(isManager || file.uploaded_by_id === user.id) && (
                          <button 
                            onClick={() => handleDeleteFile(file.id)}
                            className="p-2.5 bg-white text-slate-400 hover:text-rose-600 rounded-xl border border-slate-100 shadow-sm transition-all"
                          >
                            <Trash2 size={20} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )) : (
                  <div className="py-12 text-center text-slate-400 border-2 border-dashed border-slate-100 rounded-3xl">
                    No files uploaded yet.
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Expert Comments Section */}
          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-6">
                <History size={20} className="text-amber-600" />
                Expert Guidance & Feedback
              </h3>

              <div className="space-y-4 mb-8">
                {task.expertComments?.length > 0 ? task.expertComments.map((comment: any) => (
                  <div key={comment.id} className="p-5 bg-amber-50/30 border border-amber-100 rounded-2xl relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-1 h-full bg-amber-400"></div>
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Expert: {comment.expert_name}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">• Added by {comment.user_name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          {new Date(comment.created_at).toLocaleString()}
                        </p>
                        {(isManager || comment.user_id === user.id) && (
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => setEditingComment({ id: comment.id, content: comment.content, type: 'expert', expert_name: comment.expert_name })}
                              className="p-1 text-slate-400 hover:text-indigo-600 transition-colors"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button 
                              onClick={() => handleDeleteComment(comment.id, 'expert')}
                              className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">{comment.content}</p>
                  </div>
                )) : (
                  <div className="text-center py-8 text-slate-400 italic text-sm bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    No expert comments yet.
                  </div>
                )}
              </div>

              {task.status !== 'Closed' && (
                <form onSubmit={handleAddExpertComment} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Expert Name</label>
                      <input 
                        type="text"
                        value={expertName}
                        onChange={(e) => setExpertName(e.target.value)}
                        placeholder="Enter expert's name..."
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none transition-all text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <textarea 
                      value={newExpertComment}
                      onChange={(e) => setNewExpertComment(e.target.value)}
                      placeholder="Add expert guidance or feedback..."
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none transition-all text-sm min-h-[80px]"
                    />
                    <div className="flex justify-end">
                      <button 
                        type="submit"
                        disabled={!newExpertComment.trim() || !expertName.trim()}
                        className="flex items-center gap-2 px-6 py-2.5 bg-amber-600 text-white rounded-xl hover:bg-amber-700 transition-all shadow-lg shadow-amber-100 disabled:opacity-50 font-bold text-sm"
                      >
                        <Send size={18} />
                        Post Expert Comment
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </section>

          {/* Comments Section */}
          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-6">
                <MessageSquare size={20} className="text-indigo-600" />
                Discussion History
              </h3>

              <div className="space-y-6 mb-8 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                {task.comments && task.comments.length > 0 ? task.comments.map((comment: any) => (
                  <div key={comment.id} className="flex gap-4 group">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center shrink-0 text-xs font-bold text-slate-500 border border-slate-200 group-hover:bg-indigo-50 group-hover:border-indigo-100 transition-colors">
                      {comment.user_name.split(' ').map((n: string) => n[0]).join('')}
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-slate-900">{comment.user_name}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">
                            {new Date(comment.created_at).toLocaleString()}
                          </p>
                        </div>
                        {(isManager || comment.user_id === user.id) && (
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => setEditingComment({ id: comment.id, content: comment.content, type: 'normal' })}
                              className="p-1 text-slate-400 hover:text-indigo-600 transition-colors"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button 
                              onClick={() => handleDeleteComment(comment.id, 'normal')}
                              className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl rounded-tl-none text-sm text-slate-700 leading-relaxed">
                        {comment.content}
                      </div>
                    </div>
                  </div>
                )) : (
                  <div className="text-center py-8 text-slate-400 italic text-sm">
                    No discussion history yet.
                  </div>
                )}
              </div>

              {task.status !== 'Closed' && (
                <form onSubmit={handleAddComment} className="relative">
                  <input 
                    type="text" 
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Type a message or note..."
                    className="w-full pl-6 pr-14 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                  <button 
                    type="submit"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                  >
                    <Send size={18} />
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-8">
          <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6">Activity History</h3>
            <div className="space-y-6 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {task.activityLog?.map((log: any) => (
                <div key={log.id} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className={cn(
                      "w-3 h-3 rounded-full ring-4",
                      log.action_type === 'Approve' ? "bg-emerald-500 ring-emerald-50" :
                      log.action_type === 'Reject' ? "bg-rose-500 ring-rose-50" :
                      "bg-indigo-500 ring-indigo-50"
                    )}></div>
                    <div className="w-0.5 h-full bg-slate-100 my-1"></div>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-slate-900">{log.action_type}</p>
                    <p className="text-xs text-slate-600 mb-1">{log.action_note}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">
                      {log.user_name} • {new Date(log.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
              <div className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-emerald-50"></div>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Task Created</p>
                  <p className="text-xs text-slate-500">{new Date(task.created_at).toLocaleString()}</p>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-indigo-900 rounded-3xl p-8 text-white shadow-xl shadow-indigo-100">
            <h3 className="text-sm font-bold text-indigo-300 uppercase tracking-widest mb-6">Quick Actions</h3>
            <div className="space-y-3">
              {isAssignee && task.status === 'Draft' && (
                <button 
                  onClick={() => handleStatusChange('In Progress')}
                  className="w-full flex items-center justify-between p-4 bg-white/10 hover:bg-white/20 rounded-2xl transition-all group"
                >
                  <span className="font-bold">Start Working</span>
                  <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
              <Link to="/reports" className="w-full flex items-center justify-between p-4 bg-white/10 hover:bg-white/20 rounded-2xl transition-all group">
                <span className="font-bold">View Performance</span>
                <ArrowUpRight size={18} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              </Link>
            </div>
          </section>
        </div>
      </div>
      {/* Edit Comment Modal */}
      <AnimatePresence>
        {editingComment && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl">
              <div className="p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-slate-900">Edit {editingComment.type === 'expert' ? 'Expert Comment' : 'Comment'}</h3>
                  <button onClick={() => setEditingComment(null)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl transition-all">
                    <X size={20} />
                  </button>
                </div>
                <div className="space-y-4">
                  {editingComment.type === 'expert' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Expert Name</label>
                      <input 
                        type="text"
                        value={editingComment.expert_name || ""}
                        onChange={(e) => setEditingComment({ ...editingComment, expert_name: e.target.value })}
                        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Content</label>
                    <textarea 
                      value={editingComment.content}
                      onChange={(e) => setEditingComment({ ...editingComment, content: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm min-h-[150px]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setEditingComment(null)} className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                  <button 
                    onClick={handleUpdateComment}
                    className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 font-bold text-sm flex items-center gap-2"
                  >
                    <Save size={18} />
                    Save Changes
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Task Modal */}
      <AnimatePresence>
        {isEditingTask && editTaskData && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto custom-scrollbar">
              <div className="p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-slate-900">Edit Task Details</h3>
                  <button onClick={() => setIsEditingTask(false)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl transition-all">
                    <X size={20} />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase">Topic</label>
                    <input 
                      type="text"
                      value={editTaskData.topic}
                      onChange={(e) => setEditTaskData({ ...editTaskData, topic: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase">Reference</label>
                    <input 
                      type="text"
                      value={editTaskData.reference}
                      onChange={(e) => setEditTaskData({ ...editTaskData, reference: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-slate-400 uppercase">Summary</label>
                    <textarea 
                      value={editTaskData.summary}
                      onChange={(e) => setEditTaskData({ ...editTaskData, summary: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm min-h-[100px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase">Deadline</label>
                    <input 
                      type="date"
                      value={editTaskData.deadline}
                      onChange={(e) => setEditTaskData({ ...editTaskData, deadline: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase">Priority</label>
                    <select 
                      value={editTaskData.priority}
                      onChange={(e) => setEditTaskData({ ...editTaskData, priority: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button onClick={() => setIsEditingTask(false)} className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                  <button 
                    onClick={handleUpdateTask}
                    className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 font-bold text-sm flex items-center gap-2"
                  >
                    <Save size={18} />
                    Save Task
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reject Modal */}
      <AnimatePresence>
        {showRejectModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
              <div className="p-8 space-y-6">
                <h3 className="text-xl font-bold text-slate-900">Reject Task</h3>
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-400 uppercase">Rejection Reason (Mandatory)</label>
                  <textarea 
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Enter reason for rejection..."
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-rose-500 outline-none transition-all text-sm min-h-[120px]"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setShowRejectModal(false)} className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                  <button 
                    onClick={handleReject}
                    disabled={!rejectionReason.trim()}
                    className="px-6 py-2.5 bg-rose-600 text-white rounded-xl hover:bg-rose-700 transition-all shadow-lg shadow-rose-100 disabled:opacity-50 font-bold text-sm"
                  >
                    Confirm Reject
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Approve Modal */}
      <AnimatePresence>
        {showApproveModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
              <div className="p-8 space-y-6 text-center">
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Approve Task</h3>
                <p className="text-slate-500 text-sm">Task approved. Please select the next action:</p>
                <div className="grid grid-cols-1 gap-3">
                  <button 
                    onClick={() => handleApprove('Share with Undersecretary Office')}
                    className="w-full p-4 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-2xl font-bold text-sm transition-all text-left flex items-center justify-between group"
                  >
                    Share with Undersecretary Office
                    <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button 
                    onClick={() => handleApprove('Archive')}
                    className="w-full p-4 bg-slate-50 text-slate-600 hover:bg-slate-100 rounded-2xl font-bold text-sm transition-all text-left flex items-center justify-between group"
                  >
                    Archive Directly
                    <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
                <button onClick={() => setShowApproveModal(false)} className="text-sm font-bold text-slate-400 hover:text-slate-600">Cancel</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Send to Undersecretary Modal */}
      <AnimatePresence>
        {showUndersecretaryModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
              <div className="p-8 space-y-6">
                <h3 className="text-xl font-bold text-slate-900">Send to Undersecretary</h3>
                
                {error && (
                  <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl flex items-center gap-3 text-sm font-medium">
                    <AlertCircle size={18} />
                    {error}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Date Sent (Required)</label>
                    <input 
                      type="date" 
                      value={undersecretaryDate}
                      onChange={(e) => setUndersecretaryDate(e.target.value)}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Comments (Optional)</label>
                    <textarea 
                      value={undersecretaryNotes}
                      onChange={(e) => setUndersecretaryNotes(e.target.value)}
                      placeholder="Add any notes about this submission..."
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm min-h-[100px]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setShowUndersecretaryModal(false)} className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                  <button 
                    onClick={handleSendToUndersecretary}
                    className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 font-bold text-sm"
                  >
                    Confirm Submission
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Response Modal */}
      <AnimatePresence>
        {showResponseModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
              <div className="p-8 space-y-6">
                <h3 className="text-xl font-bold text-slate-900">Record Undersecretary Response</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Response Date (Required)</label>
                    <input 
                      type="date" 
                      value={responseDate}
                      onChange={(e) => setResponseDate(e.target.value)}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Response Notes (Required)</label>
                    <textarea 
                      value={responseNotes}
                      onChange={(e) => setResponseNotes(e.target.value)}
                      placeholder="Enter the response details..."
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm min-h-[100px]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <button 
                    onClick={() => handleAddResponse('Send back to Manager')}
                    disabled={!responseNotes.trim()}
                    className="w-full p-4 bg-indigo-600 text-white hover:bg-indigo-700 rounded-2xl font-bold text-sm transition-all text-left flex items-center justify-between group disabled:opacity-50"
                  >
                    Send back to Manager
                    <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button 
                    onClick={() => handleAddResponse('Archive Directly')}
                    disabled={!responseNotes.trim()}
                    className="w-full p-4 bg-slate-900 text-white hover:bg-black rounded-2xl font-bold text-sm transition-all text-left flex items-center justify-between group disabled:opacity-50"
                  >
                    Archive Directly
                    <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
                <button onClick={() => setShowResponseModal(false)} className="w-full text-sm font-bold text-slate-400 hover:text-slate-600">Cancel</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Upload Modal */}
      <AnimatePresence>
        {showUploadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl"
            >
              <div className="p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-slate-900">Upload File</h3>
                  <button onClick={() => setShowUploadModal(false)} className="text-slate-400 hover:text-slate-600">
                    <MoreVertical size={20} />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Upload Type</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button 
                        onClick={() => setUploadType("Submitted Work")}
                        className={cn(
                          "px-4 py-2 rounded-xl text-sm font-bold border transition-all",
                          uploadType === "Submitted Work" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        )}
                      >
                        Submitted Work
                      </button>
                      <button 
                        onClick={() => setUploadType("Proof")}
                        className={cn(
                          "px-4 py-2 rounded-xl text-sm font-bold border transition-all",
                          uploadType === "Proof" ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        )}
                      >
                        Proof
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Comment / Description</label>
                    <textarea 
                      value={uploadDescription}
                      onChange={(e) => setUploadDescription(e.target.value)}
                      placeholder="Describe this upload..."
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm min-h-[100px]"
                    />
                  </div>

                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center hover:border-indigo-400 hover:bg-indigo-50/50 transition-all cursor-pointer group"
                  >
                    <Upload size={32} className="mx-auto text-slate-300 group-hover:text-indigo-500 mb-2" />
                    <p className="text-sm font-bold text-slate-600">Click to select file</p>
                    <p className="text-xs text-slate-400">Max size 10MB</p>
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileUpload} 
                      className="hidden" 
                    />
                  </div>
                </div>

                {uploading && (
                  <div className="flex items-center justify-center gap-2 text-indigo-600 font-bold text-sm">
                    <Clock className="animate-spin" size={18} />
                    Uploading...
                  </div>
                )}

                <div className="flex justify-end pt-4">
                  <button 
                    onClick={() => setShowUploadModal(false)}
                    className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmModal?.show && (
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
                    <Trash2 size={24} />
                  </div>
                  <h3 className="text-xl font-bold">{confirmModal.title}</h3>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {confirmModal.message}
                </p>
                <div className="flex justify-end gap-3 pt-4">
                  <button 
                    onClick={() => setConfirmModal(null)}
                    className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={confirmModal.onConfirm}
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
