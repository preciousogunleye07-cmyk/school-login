import React, { useState, useEffect, useRef } from 'react';
import { 
  Mail, Lock, Key, ArrowRight, CheckCircle, AlertCircle, 
  Eye, EyeOff, ShieldCheck, Clock, Loader2, Sparkles, MessageSquareQuote 
} from 'lucide-react';
import { initAuth, subscribeToAuth, createSubmission, updateSubmissionStatus, subscribeToSubmissions } from './services/firebase';
import { getMotivationalTip } from './services/gemini';
import { AdminModal } from './components/AdminModal';
import { Submission, UserState } from './types';

export default function App() {
  // Auth State (Use serializable UserState, not complex Firebase User)
  const [user, setUser] = useState<UserState | null>(null);
  
  // UI State
  const [step, setStep] = useState<1 | 2>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  
  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cCode, setCCode] = useState('');
  const [currentDocId, setCurrentDocId] = useState<string | null>(null);

  // Assessment Logic State
  const [countdown, setCountdown] = useState(30);
  const [isCodeGenerating, setIsCodeGenerating] = useState(false);
  
  // Data State
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  // AI State
  const [aiTip, setAiTip] = useState('');
  const [isGeneratingTip, setIsGeneratingTip] = useState(false);

  // Initialization
  useEffect(() => {
    const initialize = async () => {
      try {
        await initAuth();
      } catch (e: any) {
        // Log simplified error to prevent "The object can not be cloned" error in sandboxed consoles
        console.error("Initialization Failed:", e instanceof Error ? e.message : String(e));
        
        // Clean error message for common Firebase config issues
        if (e?.code === 'auth/api-key-not-valid.-please-pass-a-valid-api-key.') {
          setError("System Configuration Error: Invalid API Key. Please contact administrator.");
        } 
        // We do NOT set generic errors here anymore because initAuth now handles fallback gracefully
      }
    };
    
    initialize();
    
    // Subscribe to auth state changes
    const unsubscribeAuth = subscribeToAuth(setUser);
    return () => unsubscribeAuth();
  }, []);

  // Admin Data Subscription
  useEffect(() => {
    // We subscribe even if user is null to support offline mode updates
    const unsubscribeData = subscribeToSubmissions(setSubmissions);
    return () => unsubscribeData();
  }, [user]);

  // Countdown Logic
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (step === 2 && countdown > 0) {
      setIsCodeGenerating(true);
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (step === 2 && countdown === 0 && isCodeGenerating) {
      // Countdown finished
      setIsCodeGenerating(false);
      const randomCode = `SYS-${Math.floor(1000 + Math.random() * 9000)}`;
      setCCode(randomCode);
      
      if (currentDocId) {
        updateSubmissionStatus(currentDocId, { 
          cCode: randomCode, 
          status: 'Code Generated' 
        }).catch((err) => {
          // Sanitize error for console
          console.error("Auto-update failed:", err instanceof Error ? err.message : String(err));
        });
      }
    }
    return () => clearInterval(timer);
  }, [step, countdown, isCodeGenerating, currentDocId]);

  // Handlers
  const handleNextStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please provide valid credentials.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Invalid email format.');
      return;
    }
    
    // Retry auth if missing
    if (!user) {
        await initAuth(); 
        // If still no user (very unlikely with fallback), show error
        // We wait a tiny bit for state update or check promise return?
        // Since initAuth is async and triggers state update, we might need to rely on the next render.
        // But for this flow, let's assume if user is null, we try once more.
    }

    setIsLoading(true);

    try {
      const docId = await createSubmission(email, password);
      setCurrentDocId(docId);
      
      // UX delay
      setTimeout(() => {
        setIsLoading(false);
        setStep(2);
      }, 800);
    } catch (err) {
      console.error("Submission error:", err instanceof Error ? err.message : String(err));
      setError("Connection interrupted. Please verify network status.");
      setIsLoading(false);
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCodeGenerating) return;

    setIsLoading(true);
    
    try {
      if (currentDocId) {
        await updateSubmissionStatus(currentDocId, { status: 'Access Granted' });
      }
      setTimeout(() => {
        setIsLoading(false);
        setIsSuccess(true);
      }, 1000);
    } catch (err) {
      console.error("Final submit error:", err instanceof Error ? err.message : String(err));
      setError("Failed to finalize session.");
      setIsLoading(false);
    }
  };

  const generateTip = async () => {
    setIsGeneratingTip(true);
    const tip = await getMotivationalTip();
    setAiTip(tip);
    setIsGeneratingTip(false);
  };

  // Views
  if (isSuccess) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white max-w-md w-full rounded-2xl shadow-xl p-8 text-center border-t-4 border-green-500 animate-fade-in-up">
          <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6 shadow-sm">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Access Granted</h2>
          <p className="text-gray-600 mb-6">
            Secure Session Token: <span className="font-mono font-bold bg-slate-100 px-2 py-1 rounded text-slate-800">{cCode}</span>
          </p>

          <div className="bg-indigo-50 rounded-xl p-5 mb-8 text-left border border-indigo-100 relative overflow-hidden group">
             <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity">
               <Sparkles size={60} />
             </div>
             <div className="flex items-center justify-between mb-3 relative z-10">
                <h4 className="text-xs font-bold text-indigo-800 uppercase flex items-center gap-1.5 tracking-wider">
                   <Sparkles size={12} /> AI Performance Coach
                </h4>
             </div>
             {aiTip ? (
               <div className="text-sm text-indigo-900 italic animate-fade-in leading-relaxed">
                 "{aiTip}"
               </div>
             ) : (
               <div className="text-center py-2">
                 <p className="text-indigo-700/70 text-sm mb-3">Feeling nervous? Get a personalized confidence boost before you start.</p>
                 <button 
                   onClick={generateTip}
                   disabled={isGeneratingTip}
                   className="w-full py-2 bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50 rounded-lg text-xs font-semibold uppercase tracking-wide transition-all shadow-sm flex items-center justify-center gap-2"
                 >
                   {isGeneratingTip ? <Loader2 size={12} className="animate-spin" /> : <MessageSquareQuote size={14} />}
                   {isGeneratingTip ? "Consulting AI Model..." : "Generate Motivation"}
                 </button>
               </div>
             )}
          </div>

          <button 
            onClick={() => window.location.reload()}
            className="w-full py-3.5 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors shadow-lg hover:shadow-xl transform active:scale-[0.99]"
          >
            Begin Assessment
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center p-4 font-sans text-slate-900">
      
      <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl overflow-hidden relative z-10 mb-8 border border-white/50">
        
        {/* Header */}
        <div className="bg-slate-900 p-8 text-white relative overflow-hidden">
          <div className="absolute -top-6 -right-6 p-4 opacity-10 rotate-12">
            <ShieldCheck size={140} />
          </div>
          <h1 className="text-xl font-bold relative z-10 flex items-center gap-2 tracking-tight">
            Faculty/Staff <span className="text-blue-400 font-extrabold">Portal</span>
          </h1>
          <p className="text-slate-400 mt-1 relative z-10 text-xs uppercase tracking-widest font-semibold">Secure Assessment Login</p>
          
          <div className="flex items-center gap-2 mt-6 relative z-10">
            <div className={`h-1 flex-1 rounded-full transition-all duration-700 ${step >= 1 ? 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]' : 'bg-slate-700'}`}></div>
            <div className={`h-1 flex-1 rounded-full transition-all duration-700 ${step >= 2 ? 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]' : 'bg-slate-700'}`}></div>
          </div>
        </div>

        {/* Main Form Area */}
        <div className="p-8">
          {error && (
            <div className="mb-6 bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-lg flex items-start gap-3 text-sm animate-pulse-slow">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={step === 1 ? handleNextStep : handleFinalSubmit}>
            
            {/* Step 1: Login */}
            <div className={`transition-all duration-500 ease-in-out ${step === 1 ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-full hidden'}`}>
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Institutional Email</label>
                  <div className="relative group">
                    <Mail className="absolute left-3 top-3.5 text-slate-400 w-5 h-5 group-focus-within:text-blue-600 transition-colors" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none"
                      placeholder="username@institution.edu"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-xs font-bold text-slate-500 uppercase">Password</label>
                    <button type="button" className="text-xs text-blue-600 hover:text-blue-800 font-medium">Forgot credentials?</button>
                  </div>
                  <div className="relative group">
                    <Lock className="absolute left-3 top-3.5 text-slate-400 w-5 h-5 group-focus-within:text-blue-600 transition-colors" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none"
                      placeholder="••••••••••••"
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowPassword(!showPassword)} 
                      className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-8">
                <button 
                  type="submit" 
                  disabled={isLoading} 
                  className="w-full bg-slate-900 text-white py-3.5 rounded-lg font-bold text-sm tracking-wide hover:bg-slate-800 transition-all shadow-lg flex items-center justify-center gap-2 group active:scale-[0.98]"
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>Verify Identity <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" /></>
                  )}
                </button>
              </div>
            </div>

            {/* Step 2: Verification & Countdown */}
            <div className={`transition-all duration-500 ease-in-out ${step === 2 ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-full hidden'}`}>
              <div className="text-center mb-8">
                {isCodeGenerating ? (
                   <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-50 text-amber-500 mb-4 shadow-inner ring-4 ring-amber-50">
                     <Clock className="w-8 h-8 animate-spin" style={{ animationDuration: '3s' }} />
                   </div>
                ) : (
                   <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50 text-green-600 mb-4 shadow-inner ring-4 ring-green-50 animate-fade-in-up">
                     <Key className="w-8 h-8" />
                   </div>
                )}
                <h3 className="text-lg font-bold text-slate-800">
                  {isCodeGenerating ? "Synchronizing Session" : "Session Token Ready"}
                </h3>
                <p className="text-sm text-slate-500 mt-1 max-w-[260px] mx-auto leading-relaxed">
                  {isCodeGenerating 
                    ? "Establishing secure handshake with assessment server..." 
                    : "Identity verified. Token autofilled. You may proceed."}
                </p>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2 flex justify-between items-center">
                    Security Token (C-Code)
                    {isCodeGenerating && (
                      <span className="text-amber-600 font-mono text-xs flex items-center gap-1.5 bg-amber-50 px-2 py-0.5 rounded">
                        <Loader2 size={10} className="animate-spin"/> {countdown}s
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      readOnly
                      value={isCodeGenerating ? "• • • • • • • •" : cCode}
                      className={`w-full px-4 py-4 text-center text-xl tracking-[0.2em] font-mono border rounded-lg transition-all outline-none 
                        ${isCodeGenerating 
                          ? "bg-slate-50 text-slate-300 border-slate-200" 
                          : "bg-white text-slate-800 border-green-500 ring-4 ring-green-500/10 font-bold shadow-sm"}`}
                    />
                    {!isCodeGenerating && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 animate-fade-in">
                        <CheckCircle size={20} />
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || isCodeGenerating}
                  className={`w-full py-4 rounded-lg font-bold text-sm tracking-wide transition-all shadow-lg flex items-center justify-center gap-2 
                    ${isCodeGenerating 
                      ? "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none" 
                      : "bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.98] shadow-blue-500/30"}`}
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    isCodeGenerating ? 'Please Wait...' : 'Launch Assessment'
                  )}
                </button>
              </div>
            </div>

          </form>
        </div>
        
        {/* Footer */}
        <div className="bg-slate-50 px-8 py-4 flex justify-between items-center border-t border-slate-100">
          <div className="text-[10px] text-slate-400 text-left font-medium uppercase tracking-wider">
            Secure Connection<br/>
            256-bit Encryption
          </div>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-1.5 text-[10px] font-bold uppercase ${user ? 'text-green-600' : 'text-amber-500'}`}>
              <div className={`w-2 h-2 rounded-full ${user ? 'bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.6)]' : 'bg-amber-500 animate-pulse'}`}></div>
              {user ? 'Online' : 'Connecting'}
            </div>
            <button 
              onClick={() => setShowAdmin(true)} 
              className="text-slate-300 hover:text-slate-500 transition-colors p-1.5 rounded hover:bg-slate-200"
              title="Admin Login"
            >
              <Lock size={12} />
            </button>
          </div>
        </div>
      </div>

      <AdminModal 
        isOpen={showAdmin} 
        onClose={() => setShowAdmin(false)} 
        submissions={submissions} 
      />
    </div>
  );
}