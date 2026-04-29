import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { getAnalytics } from '../services/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { AlertCircle, CheckCircle, Clock, TrendingUp, RefreshCw } from 'lucide-react';
import { io } from 'socket.io-client';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/NotificationContext';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

const STATUS_BADGE = {
  'Pending':     'bg-amber-100 text-amber-700',
  'In Progress': 'bg-blue-100 text-blue-700',
  'Resolved':    'bg-green-100 text-green-700',
};

export default function Dashboard() {
  const { user } = useContext(AuthContext);
  const { addToast } = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const socketRef = useRef(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getAnalytics();
      setAnalytics(res.data);
    } catch (err) {
      setError('Failed to load analytics. Is the backend running?');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time updates via socket.io
  useEffect(() => {
    socketRef.current = io('http://localhost:5000');

    socketRef.current.on('newComplaint', (data) => {
      addToast(`New complaint: "${data.title}"`, 'info');
      loadData(true);
    });

    socketRef.current.on('statusUpdate', (data) => {
      addToast(`Status updated to: ${data.status}`, 'success');
      loadData(true);
    });

    return () => socketRef.current?.disconnect();
  }, [loadData]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
    </div>
  );

  if (error) return (
    <div className="p-6">
      <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center gap-3">
        <AlertCircle size={20} />
        <span className="text-sm">{error}</span>
        <button onClick={() => loadData()} className="ml-auto text-red-600 hover:text-red-800 font-medium text-sm">Retry</button>
      </div>
    </div>
  );

  const categoryChartData = (analytics?.byCategory || []).map(item => ({
    name: item._id || 'Unknown',
    count: item.count,
  }));

  const deptChartData = (analytics?.byDepartment || [])
    .filter(d => d.name)
    .map(d => ({ name: d.name, value: d.count }));

  const statCards = [
    { label: 'Pending',     value: analytics?.pending || 0,          icon: AlertCircle, color: 'text-amber-600',  bg: 'bg-amber-50' },
    { label: 'In Progress', value: analytics?.inProgress || 0,       icon: Clock,       color: 'text-blue-600',  bg: 'bg-blue-50' },
    { label: 'Resolved',    value: analytics?.resolved || 0,         icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Total',       value: analytics?.totalComplaints || 0,  icon: TrendingUp,  color: 'text-purple-600',bg: 'bg-purple-50' },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <button
          onClick={() => loadData()}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg hover:bg-white transition-colors border border-gray-200 bg-white"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center mb-3`}>
              <Icon className={color} size={20} />
            </div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-sm text-gray-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar chart: by category */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <h2 className="font-semibold text-gray-800 mb-4">Complaints by Category</h2>
          {categoryChartData.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-10">No data yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={categoryChartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Pie chart: by department */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <h2 className="font-semibold text-gray-800 mb-4">Complaints by Department</h2>
          {deptChartData.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-10">No department assignments yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={deptChartData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {deptChartData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top upvoted */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <h2 className="font-semibold text-gray-800 mb-4">Top Upvoted Issues</h2>
          {(!analytics?.topUpvoted?.length) ? (
            <p className="text-center text-gray-400 text-sm py-6">No complaints yet</p>
          ) : (
            <div className="space-y-2">
              {analytics.topUpvoted.map((c, i) => (
                <div key={c._id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-50">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                    {i + 1}
                  </span>
                  <span className="flex-1 text-sm text-gray-700 truncate">{c.title}</span>
                  <span className="text-sm font-semibold text-blue-600">{c.upvotes?.length || 0}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent complaints */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
          <h2 className="font-semibold text-gray-800 mb-4">Recent Complaints</h2>
          {(!analytics?.recentComplaints?.length) ? (
            <p className="text-center text-gray-400 text-sm py-6">No complaints yet</p>
          ) : (
            <div className="space-y-2">
              {analytics.recentComplaints.slice(0, 6).map(c => (
                <div key={c._id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-700 truncate font-medium">{c.title}</p>
                    <p className="text-xs text-gray-400">{c.createdBy?.name} · {c.category}</p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[c.status] || 'bg-gray-100 text-gray-600'}`}>
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
