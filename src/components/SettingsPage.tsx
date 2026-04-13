import React, { useState, useEffect } from "react";
import { 
  Settings, 
  Save, 
  MessageSquare, 
  Bell, 
  Shield, 
  Database,
  Loader2,
  CheckCircle2,
  Users,
  Plus,
  Trash2,
  Edit2,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import socket from "../lib/socket";
import { cn } from "../lib/utils";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'message' | 'users'>('message');
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [userData, setUserData] = useState({ email: '', name: '', role: 'staff', password: 'password123' });

  const fetchUsers = async () => {
    const res = await fetch("/api/users_list"); // I need to add this route to server.ts
    const data = await res.json();
    setUsers(data);
  };

  useEffect(() => {
    fetch("/api/settings")
      .then(res => res.json())
      .then(data => {
        setWelcomeMessage(data.welcome_message || "");
        setLoading(false);
      });
    fetchUsers();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);

    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "welcome_message", value: welcomeMessage }),
      });

      if (res.ok) {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      }
    } catch (err) {
      console.error("Failed to save settings", err);
    } finally {
      setSaving(false);
    }
  };

  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editingUser ? "PATCH" : "POST";
    const url = editingUser ? `/api/users/${editingUser.id}` : "/api/users";
    
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userData),
      });
      if (res.ok) {
        setShowUserModal(false);
        setEditingUser(null);
        setUserData({ email: '', name: '', role: 'staff', password: 'password123' });
        fetchUsers();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUser = async (id: number) => {
    if (!confirm("Are you sure you want to delete this user?")) return;
    await fetch(`/api/users/${id}`, { method: "DELETE" });
    fetchUsers();
  };

  if (loading) return <div className="flex items-center justify-center h-full"><Settings className="animate-spin text-indigo-600" size={48} /></div>;

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">System Settings</h1>
        <p className="text-slate-500">Configure global application parameters and manage user accounts.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-1 space-y-2">
          <button 
            onClick={() => setActiveTab('message')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 font-bold rounded-xl border transition-all shadow-sm",
              activeTab === 'message' ? "bg-white text-indigo-600 border-indigo-100" : "text-slate-500 border-transparent hover:bg-white"
            )}
          >
            <MessageSquare size={18} />
            <span>Dashboard Message</span>
          </button>
          <button 
            onClick={() => setActiveTab('users')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 font-bold rounded-xl border transition-all shadow-sm",
              activeTab === 'users' ? "bg-white text-indigo-600 border-indigo-100" : "text-slate-500 border-transparent hover:bg-white"
            )}
          >
            <Users size={18} />
            <span>User Management</span>
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 text-slate-500 font-bold hover:bg-white rounded-xl transition-all">
            <Bell size={18} />
            <span>Notifications</span>
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 text-slate-500 font-bold hover:bg-white rounded-xl transition-all">
            <Shield size={18} />
            <span>Security</span>
          </button>
        </div>

        <div className="md:col-span-3">
          {activeTab === 'message' ? (
            <motion.form 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              onSubmit={handleSave} 
              className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8 space-y-8"
            >
              <div className="space-y-6">
                <div className="flex items-center gap-3 pb-4 border-b border-slate-50">
                  <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
                    <MessageSquare size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">Manager Dashboard Message</h3>
                    <p className="text-xs text-slate-400">This message appears at the top of the manager dashboard.</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Welcome Message Content</label>
                  <textarea 
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    rows={6}
                    className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-slate-800 leading-relaxed"
                    placeholder="Enter a message for the management team..."
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-4">
                <div className="flex items-center gap-2">
                  {success && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex items-center gap-2 text-emerald-600 font-bold text-sm"
                    >
                      <CheckCircle2 size={18} />
                      Settings saved successfully!
                    </motion.div>
                  )}
                </div>
                <button 
                  type="submit" 
                  disabled={saving}
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-2xl font-bold shadow-xl shadow-indigo-100 transition-all active:scale-95 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                  <span>Save Changes</span>
                </button>
              </div>
            </motion.form>
          ) : (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white rounded-3xl border border-slate-100 shadow-sm p-8 space-y-6"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
                    <Users size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">User Accounts</h3>
                    <p className="text-xs text-slate-400">Manage staff and manager roles and access.</p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setEditingUser(null);
                    setUserData({ email: '', name: '', role: 'staff', password: 'password123' });
                    setShowUserModal(true);
                  }}
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-md shadow-indigo-100"
                >
                  <Plus size={18} />
                  Add User
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-50">
                      <th className="px-4 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Name</th>
                      <th className="px-4 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Email</th>
                      <th className="px-4 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Role</th>
                      <th className="px-4 py-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-4 py-4 font-bold text-slate-900">{u.name}</td>
                        <td className="px-4 py-4 text-slate-600">{u.email}</td>
                        <td className="px-4 py-4 text-center">
                          <span className={cn(
                            "px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase",
                            u.role === 'manager' ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-600"
                          )}>
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button 
                              onClick={() => {
                                setEditingUser(u);
                                setUserData({ email: u.email, name: u.name, role: u.role, password: '' });
                                setShowUserModal(true);
                              }}
                              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                            >
                              <Edit2 size={16} />
                            </button>
                            <button 
                              onClick={() => handleDeleteUser(u.id)}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* User Modal */}
      <AnimatePresence>
        {showUserModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }} 
              className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl"
            >
              <form onSubmit={handleUserSubmit} className="p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-slate-900">{editingUser ? 'Edit User' : 'Add New User'}</h3>
                  <button type="button" onClick={() => setShowUserModal(false)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl transition-all">
                    <X size={20} />
                  </button>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase">Full Name</label>
                    <input 
                      type="text"
                      required
                      value={userData.name}
                      onChange={(e) => setUserData({ ...userData, name: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase">Email Address</label>
                    <input 
                      type="email"
                      required
                      value={userData.email}
                      onChange={(e) => setUserData({ ...userData, email: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase">Role</label>
                    <select 
                      value={userData.role}
                      onChange={(e) => setUserData({ ...userData, role: e.target.value })}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                    >
                      <option value="staff">Staff</option>
                      <option value="manager">Manager</option>
                    </select>
                  </div>
                  {!editingUser && (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase">Password</label>
                      <input 
                        type="password"
                        required
                        value={userData.password}
                        onChange={(e) => setUserData({ ...userData, password: e.target.value })}
                        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm"
                      />
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setShowUserModal(false)} className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                  <button 
                    type="submit"
                    className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 font-bold text-sm"
                  >
                    {editingUser ? 'Update User' : 'Create User'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
