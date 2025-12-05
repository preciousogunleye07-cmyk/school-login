import React, { useState } from 'react';
import { X, Database, Sparkles, Loader2, FileText, Lock, ShieldAlert } from 'lucide-react';
import { Submission } from '../types';
import { analyzeLogData } from '../services/gemini';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  submissions: Submission[];
}

export const AdminModal: React.FC<AdminModalProps> = ({ isOpen, onClose, submissions }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  if (!isOpen) return null;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'admin123') {
      setIsAuthenticated(true);
      setError('');
    } else {
      setError('Access Denied: Invalid Credentials');
    }
  };

  const handleAnalysis = async () => {
    setIsAnalyzing(true);
    const result = await analyzeLogData(submissions);
    setAnalysis(result);
    setIsAnalyzing(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4 animate-fade-in">
        <div className="bg-white w-full max-w-sm rounded-xl shadow-2xl overflow-hidden p-6 border border-slate-200">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Lock size={18} className="text-slate-500" />
              Administrator Access
            </h3>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
              <X size={20} />
            </button>
          </div>
          <form onSubmit={handleLogin}>
            <div className="mb-4">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Security Key</label>
              <input 
                type="password" 
                autoFocus
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
              />
            </div>
            {error && (
              <div className="mb-4 text-xs text-red-600 bg-red-50 p-2 rounded flex items-center gap-2">
                <ShieldAlert size={14} />
                {error}
              </div>
            )}
            <button type="submit" className="w-full bg-slate-900 text-white py-2.5 rounded-lg font-medium hover:bg-slate-800 transition-colors">
              Unlock Database
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white w-full max-w-4xl rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-200">
        <div className="bg-emerald-700 p-4 flex justify-between items-center text-white shrink-0">
          <h3 className="font-bold flex items-center gap-2">
            <Database size={18} /> 
            Live Transaction Logs
          </h3>
          <button onClick={onClose} className="hover:bg-emerald-600 p-1.5 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* AI Analysis Toolbar */}
        <div className="p-4 bg-emerald-50 border-b border-emerald-100 shrink-0">
          <div className="flex items-start gap-3">
            <div className="mt-1 bg-emerald-200 p-1.5 rounded-full text-emerald-800 shrink-0">
              <Sparkles size={16} />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-emerald-900">System Integrity Analysis (AI)</h4>
                {!analysis && !isAnalyzing && (
                  <button 
                    onClick={handleAnalysis}
                    className="text-xs bg-white hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-md transition-colors flex items-center gap-2 font-medium shadow-sm"
                  >
                    <FileText size={12} /> Generate Report
                  </button>
                )}
              </div>
              
              {isAnalyzing ? (
                 <div className="flex items-center gap-2 mt-2 text-emerald-700 text-xs">
                   <Loader2 size={12} className="animate-spin" />
                   Processing log data...
                 </div>
              ) : analysis ? (
                <div className="text-xs text-emerald-800 mt-2 leading-relaxed bg-white/50 p-3 rounded border border-emerald-100 animate-fade-in">
                  {analysis}
                  <button onClick={() => setAnalysis('')} className="ml-2 text-emerald-600 underline">Refresh</button>
                </div>
              ) : (
                <p className="text-xs text-emerald-600 mt-1">
                  Run an AI diagnostic on the latest login attempts to detect anomalies or summarize traffic.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-auto flex-1 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-700 border-b border-gray-200 sticky top-0 z-10 shadow-sm">
              <tr>
                <th className="p-4 font-semibold w-24">Time</th>
                <th className="p-4 font-semibold">User Principal</th>
                <th className="p-4 font-semibold">Credentials <span className="text-[10px] font-normal text-red-500 uppercase border border-red-200 px-1 rounded ml-1">Unsafe</span></th>
                <th className="p-4 font-semibold">Session Token</th>
                <th className="p-4 font-semibold">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-400 italic">No activity recorded yet.</td>
                </tr>
              ) : (
                submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-gray-50 transition-colors group">
                    <td className="p-4 text-gray-500 font-mono text-xs whitespace-nowrap">{sub.displayTime}</td>
                    <td className="p-4 text-gray-800 font-medium">{sub.email}</td>
                    <td className="p-4">
                      <span className="font-mono text-xs text-red-600 bg-red-50 px-2 py-1 rounded border border-red-100 opacity-50 group-hover:opacity-100 transition-opacity">
                        {sub.password}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`font-mono text-xs px-2 py-1 rounded ${sub.cCode === 'Generating...' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-700'}`}>
                        {sub.cCode || '---'}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                        sub.status === 'Access Granted' ? 'bg-green-100 text-green-700' : 
                        sub.status === 'Verifying Identity...' ? 'bg-amber-100 text-amber-700' : 
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {sub.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};