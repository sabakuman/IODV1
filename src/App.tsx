import { useState, useEffect, useRef } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, 
  ClipboardList, 
  BarChart3, 
  Settings, 
  LogOut, 
  PlusCircle, 
  Bell,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  User as UserIcon,
  Menu,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import socket from "./lib/socket";
import { cn } from "./lib/utils";

// Components
import Login from "./components/Login";
import ManagerDashboard from "./components/ManagerDashboard";
import StaffDashboard from "./components/StaffDashboard";
import TaskList from "./components/TaskList";
import TaskDetail from "./components/TaskDetail";
import CreateTask from "./components/CreateTask";
import Reports from "./components/Reports";
import SettingsPage from "./components/SettingsPage";
import Archive from "./components/Archive";
import Profile from "./components/Profile";

export type User = {
  id: number;
  email: string;
  name: string;
  role: "manager" | "staff";
};

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem("user");
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      console.error("Failed to parse user from localStorage", e);
      return null;
    }
  });

  const handleLogin = (userData: User) => {
    setUser(userData);
    localStorage.setItem("user", JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem("user");
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <Router>
      <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
        <Sidebar user={user} onLogout={handleLogout} />
        <main className="flex-1 flex flex-col overflow-hidden relative">
          <Header user={user} />
          <div className="flex-1 overflow-y-auto p-4 md:p-8">
            <Routes>
              <Route path="/" element={user.role === "manager" ? <ManagerDashboard /> : <StaffDashboard user={user} />} />
              <Route path="/tasks" element={<TaskList user={user} />} />
              <Route path="/tasks/new" element={<CreateTask user={user} />} />
              <Route path="/tasks/:id" element={<TaskDetail user={user} />} />
              <Route path="/reports" element={<Reports user={user} />} />
              <Route path="/archive" element={<Archive user={user} />} />
              <Route path="/profile" element={<Profile user={user} />} />
              {user.role === "manager" && <Route path="/settings" element={<SettingsPage />} />}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </Router>
  );
}

function NotificationBell({ user }: { user: User }) {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [show, setShow] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await fetch(`/api/notifications?userId=${user.id}`);
      const data = await res.json();
      setNotifications(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    socket.on("notifications_updated", fetchNotifications);
    return () => {
      socket.off("notifications_updated", fetchNotifications);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShow(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markAsRead = async (id: number) => {
    await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    fetchNotifications();
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        onClick={() => setShow(!show)}
        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all relative"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white"></span>
        )}
      </button>

      <AnimatePresence>
        {show && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50"
          >
            <div className="p-4 border-b border-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Notifications</h3>
              <span className="text-[10px] font-bold bg-indigo-50 text-indigo-600 px-2 py-1 rounded-full uppercase">
                {unreadCount} New
              </span>
            </div>
            <div className="max-h-96 overflow-y-auto custom-scrollbar">
              {notifications.length > 0 ? notifications.map((n) => (
                <div 
                  key={n.id} 
                  onClick={() => markAsRead(n.id)}
                  className={cn(
                    "p-4 border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer",
                    !n.is_read && "bg-indigo-50/30"
                  )}
                >
                  <p className="text-xs font-bold text-slate-900 mb-1">{n.title}</p>
                  <p className="text-xs text-slate-600 mb-2">{n.message}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-slate-400 uppercase">{new Date(n.created_at).toLocaleString()}</span>
                    {n.task_id && (
                      <Link 
                        to={`/tasks/${n.task_id}`} 
                        onClick={() => setShow(false)}
                        className="text-[9px] font-bold text-indigo-600 hover:underline uppercase"
                      >
                        View Task
                      </Link>
                    )}
                  </div>
                </div>
              )) : (
                <div className="p-8 text-center text-slate-400 text-sm">
                  No notifications yet.
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Sidebar({ user, onLogout }: { user: User; onLogout: () => void }) {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const navItems = [
    { name: "Dashboard", path: "/", icon: LayoutDashboard },
    { name: "Tasks", path: "/tasks", icon: ClipboardList },
    { name: "Archive", path: "/archive", icon: Clock },
    { name: "Reports", path: "/reports", icon: BarChart3 },
  ];

  if (user.role === "manager") {
    navItems.push({ name: "Settings", path: "/settings", icon: Settings });
  }

  return (
    <>
      {/* Mobile Menu Toggle */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-lg shadow-md"
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-300 transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          <div className="p-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-lg">
              IOD
            </div>
            <span className="text-xl font-bold text-white tracking-tight">IOD Taskflow</span>
          </div>

          <nav className="flex-1 px-4 space-y-1 mt-4">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                  location.pathname === item.path 
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/20" 
                    : "hover:bg-slate-800 hover:text-white"
                )}
              >
                <item.icon size={20} className={cn(
                  "transition-colors",
                  location.pathname === item.path ? "text-white" : "text-slate-400 group-hover:text-white"
                )} />
                <span className="font-medium">{item.name}</span>
              </Link>
            ))}
          </nav>

          <div className="p-4 mt-auto border-t border-slate-800">
            <Link 
              to="/profile"
              onClick={() => setIsOpen(false)}
              className={cn(
                "flex items-center gap-3 px-4 py-3 mb-2 rounded-xl transition-all duration-200 group",
                location.pathname === "/profile" 
                  ? "bg-slate-800 text-white" 
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              )}
            >
              <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-slate-300 border border-slate-600">
                <UserIcon size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                <p className="text-xs text-slate-500 truncate capitalize">{user.role}</p>
              </div>
            </Link>
            <button
              onClick={onLogout}
              className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-500 transition-colors"
            >
              <LogOut size={20} />
              <span className="font-medium">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

function Header({ user }: { user: User }) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-4">
        <h2 className="text-lg font-semibold text-slate-800 hidden md:block">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </h2>
      </div>
      <div className="flex items-center gap-4">
        <NotificationBell user={user} />
        <div className="h-8 w-px bg-slate-200 mx-2"></div>
        <Link to="/tasks/new" className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm">
          <PlusCircle size={18} />
          <span>New Task</span>
        </Link>
      </div>
    </header>
  );
}
