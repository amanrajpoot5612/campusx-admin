import { useState, useEffect, useCallback, useRef } from 'react';
import { getComplaints, updateComplaint, getDepartments, deleteComplaint } from '../services/api';
import { useToast } from '../context/NotificationContext';
import { io } from 'socket.io-client';
import { Search, X, Eye, Trash2, RefreshCw, AlertCircle } from 'lucide-react';

const STATUSES   = ['', 'Pending', 'In Progress', 'Resolved'];
const STATUS_BADGE = {
  'Pending':     'bg-amber-100 text-amber-700',
  'In Progress': 'bg-blue-100 text-blue-700',
  'Resolved':    'bg-green-100 text-green-700',
};

export default function Complaints() {
  const { addToast } = useToast();
  const [complaints, setComplaints]           = useState([]);
  const [departments, setDepartments]         = useState([]);
  const [selected, setSelected]               = useState(null);
  const [loading, setLoading]                 = useState(true);
  const [error, setError]                     = useState('');
  const [filter, setFilter]                   = useState({ status: '', search: '' });
  const [searchInput, setSearchInput]         = useState('');
  const socketRef = useRef(null);

  const loadComplaints = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const params = { limit: 200 };
      if (filter.status) params.status = filter.status;
      if (filter.search) params.search = filter.search;
      const res = await getComplaints(params);
      setComplaints(res.data.complaints || res.data);
    } catch (err) {
      setError('Failed to load complaints.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  const loadDepartments = useCallback(async () => {
    try {
      const res = await getDepartments();
      setDepartments(res.data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setFilter(f => ({ ...f, search: searchInput })), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Real-time updates
  useEffect(() => {
    socketRef.current = io('http://localhost:5000');
    socketRef.current.on('newComplaint', () => loadComplaints(true));
    socketRef.current.on('statusUpdate', () => loadComplaints(true));
    return () => socketRef.current?.disconnect();
  }, [loadComplaints]);

  const handleStatusChange = async (id, status) => {
    try {
      await updateComplaint(id, { status });
      setComplaints(prev => prev.map(c => c._id === id ? { ...c, status } : c));
      if (selected?._id === id) setSelected(s => ({ ...s, status }));
      addToast(`Status updated to "${status}"`, 'success');
    } catch {
      addToast('Failed to update status', 'error');
    }
  };

  const handleAssign = async (id, deptId) => {
    try {
      const res = await updateComplaint(id, { assignedToDepartment: deptId || null });
      const updated = res.data;
      setComplaints(prev => prev.map(c => c._id === id ? { ...c, assignedToDepartment: updated.assignedToDepartment } : c));
      if (selected?._id === id) setSelected(s => ({ ...s, assignedToDepartment: updated.assignedToDepartment }));
      addToast('Department assigned', 'success');
    } catch {
      addToast('Failed to assign department', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this complaint permanently?')) return;
    try {
      await deleteComplaint(id);
      setComplaints(prev => prev.filter(c => c._id !== id));
      if (selected?._id === id) setSelected(null);
      addToast('Complaint deleted', 'success');
    } catch {
      addToast('Failed to delete complaint', 'error');
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manage Complaints</h1>
          <p className="text-sm text-gray-500 mt-0.5">{complaints.length} result{complaints.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => loadComplaints()}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg hover:bg-white transition-colors border border-gray-200 bg-white"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-5 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by title or description…"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchInput && (
            <button onClick={() => { setSearchInput(''); setFilter(f => ({ ...f, search: '' })); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X size={13} />
            </button>
          )}
        </div>
        <select
          value={filter.status}
          onChange={e => setFilter(f => ({ ...f, status: e.target.value }))}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          {STATUSES.filter(Boolean).map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-4 flex items-center gap-3 text-sm">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : complaints.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <Search size={36} className="mx-auto mb-3 opacity-30" />
            <p className="font-medium">No complaints found</p>
            <p className="text-sm mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Title</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Department</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Upvotes</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {complaints.map(c => (
                  <tr key={c._id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setSelected(c)}
                        className="text-blue-600 hover:underline text-sm font-medium text-left max-w-xs truncate block"
                      >
                        {c.title}
                      </button>
                      <p className="text-xs text-gray-400 mt-0.5">{c.createdBy?.name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">{c.category}</span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={c.status}
                        onChange={e => handleStatusChange(c._id, e.target.value)}
                        className={`text-xs font-medium px-2 py-1 rounded-lg border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 ${STATUS_BADGE[c.status] || ''}`}
                      >
                        {STATUSES.filter(Boolean).map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={c.assignedToDepartment?._id || ''}
                        onChange={e => handleAssign(c._id, e.target.value)}
                        className="text-xs border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-32"
                      >
                        <option value="">Unassigned</option>
                        {departments.map(d => (
                          <option key={d._id} value={d._id}>{d.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 font-medium">{c.upvotes?.length || 0}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelected(c)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="View details"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(c._id)}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between p-5 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl">
              <h2 className="text-lg font-bold text-gray-900 pr-4">{selected.title}</h2>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 flex-shrink-0">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {selected.imageUrl && (
                <img
                  src={`http://localhost:5000${selected.imageUrl}`}
                  alt="Complaint"
                  className="w-full max-h-48 object-cover rounded-xl"
                />
              )}

              <p className="text-sm text-gray-700 leading-relaxed">{selected.description}</p>

              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  { label: 'Status',     value: selected.status },
                  { label: 'Category',   value: selected.category },
                  { label: 'Student',    value: selected.createdBy?.name || '—' },
                  { label: 'College ID', value: selected.createdBy?.collegeId || '—' },
                  { label: 'Department', value: selected.assignedToDepartment?.name || 'Unassigned' },
                  { label: 'Upvotes',    value: selected.upvotes?.length || 0 },
                  { label: 'Submitted',  value: new Date(selected.createdAt).toLocaleDateString() },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">{label}</p>
                    <p className="text-sm text-gray-800 mt-0.5 font-medium">{value}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 pt-2">
                <div className="flex-1">
                  <label className="block text-xs text-gray-500 font-medium mb-1">Update Status</label>
                  <select
                    value={selected.status}
                    onChange={e => handleStatusChange(selected._id, e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {STATUSES.filter(Boolean).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="block text-xs text-gray-500 font-medium mb-1">Assign Department</label>
                  <select
                    value={selected.assignedToDepartment?._id || ''}
                    onChange={e => handleAssign(selected._id, e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Unassigned</option>
                    {departments.map(d => (
                      <option key={d._id} value={d._id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
