import { useContext, useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { LayoutDashboard, List, LogOut, Bell, ShieldCheck, Menu, X } from 'lucide-react';
import { io } from 'socket.io-client';

const navLinks = [
  { to: '/dashboard',  icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/complaints', icon: List,             label: 'Complaints' },
];

function NotificationBell({ user }) {
  const [alerts, setAlerts]   = useState([]);
  const [open, setOpen]       = useState(false);
  const [unread, setUnread]   = useState(0);
  const socketRef             = useRef(null);

  useEffect(() => {
    socketRef.current = io('http://localhost:5000');
    if (user?._id || user?.id) {
      socketRef.current.emit('join', user._id || user.id);
    }
    socketRef.current.on('newComplaint', (data) => {
      setAlerts(prev => [{ id: Date.now(), msg: `New complaint: "${data.title}"`, time: new Date() }, ...prev].slice(0, 20));
      setUnread(n => n + 1);
    });
    socketRef.current.on('statusUpdate', (data) => {
      setAlerts(prev => [{ id: Date.now(), msg: `Status updated to: ${data.status}`, time: new Date() }, ...prev].slice(0, 20));
      setUnread(n => n + 1);
    });
    return () => socketRef.current?.disconnect();
  }, [user]);

  const handleOpen = () => {
    setOpen(v => !v);
    if (!open) setUnread(0);
  };

  return (
    <div className="relative">
      <button
        onClick={handleOpen}
        className="relative p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-72 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 overflow-hidden">
          <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 font-semibold text-sm text-gray-700">
            Admin Notifications
          </div>
          {alerts.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-8">No notifications yet</p>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-gray-50">
              {alerts.map(a => (
                <div key={a.id} className="px-4 py-3 hover:bg-gray-50">
                  <p className="text-sm text-gray-700">{a.msg}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {new Date(a.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = ({ onClose }) => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2.5 px-4 py-5 border-b border-gray-700">
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
          <ShieldCheck size={18} className="text-white" />
        </div>
        <div>
          <p className="font-bold text-white text-sm leading-tight">Campus Admin</p>
          <p className="text-xs text-gray-400">Management Panel</p>
        </div>
      </div>

      <nav className="flex-1 py-3">
        {navLinks.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 text-sm transition-colors mx-2 rounded-lg mb-0.5 ${
                isActive
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-gray-400 hover:bg-gray-700 hover:text-white'
              }`
            }
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-gray-700 p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 bg-gray-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.name}</p>
            <p className="text-xs text-gray-400 truncate">{user?.email}</p>
          </div>
          <NotificationBell user={user} />
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-sm text-red-400 hover:text-red-300 w-full transition-colors"
        >
          <LogOut size={15} />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-gray-100">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-56 bg-gray-800 flex-shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex flex-col w-56 h-full bg-gray-800 shadow-xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X size={18} />
            </button>
            <SidebarContent onClose={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile header */}
        <header className="md:hidden bg-gray-800 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setMobileOpen(true)} className="text-gray-400 hover:text-white">
            <Menu size={22} />
          </button>
          <span className="text-white font-semibold text-sm">Campus Admin</span>
          <NotificationBell user={user} />
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
