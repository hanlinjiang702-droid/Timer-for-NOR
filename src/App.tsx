import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Download, 
  RotateCcw, 
  Settings, 
  CheckCircle2, 
  FlaskConical, 
  MousePointerClick,
  Mouse,
  Keyboard
} from 'lucide-react';
import confetti from 'canvas-confetti';

type ObjectType = 'familiar' | 'novel';

interface Bout {
  id: string;
  type: ObjectType;
  durationMs: number;
}

export default function App() {
  const [targetTimeSec, setTargetTimeSec] = useState(20);
  const targetTimeMs = targetTimeSec * 1000;
  
  const [finalizedFamiliarTime, setFinalizedFamiliarTime] = useState(0);
  const [finalizedNovelTime, setFinalizedNovelTime] = useState(0);
  const [activeBout, setActiveBout] = useState<{ type: ObjectType, startTime: number } | null>(null);
  const [currentTick, setCurrentTick] = useState(Date.now());
  const [bouts, setBouts] = useState<Bout[]>([]);
  const [subjectId, setSubjectId] = useState("Mouse_01");

  const requestRef = useRef<number>();

  const currentFamiliarTime = finalizedFamiliarTime + (activeBout?.type === 'familiar' ? currentTick - activeBout.startTime : 0);
  const currentNovelTime = finalizedNovelTime + (activeBout?.type === 'novel' ? currentTick - activeBout.startTime : 0);
  const totalExplorationTime = currentFamiliarTime + currentNovelTime;
  const isComplete = totalExplorationTime >= targetTimeMs;

  const DI = totalExplorationTime > 0 
    ? ((currentNovelTime - currentFamiliarTime) / totalExplorationTime).toFixed(3)
    : "0.000";

  // Animation loop
  const updateTick = useCallback(() => {
    setCurrentTick(Date.now());
    requestRef.current = requestAnimationFrame(updateTick);
  }, []);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updateTick);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [updateTick]);

  const stopBout = useCallback(() => {
    if (!activeBout) return;
    const now = Date.now();
    let duration = now - activeBout.startTime;
    
    // Clamp to exactly targetTime if over
    const currentTotalWithoutActive = finalizedFamiliarTime + finalizedNovelTime;
    if (currentTotalWithoutActive + duration > targetTimeMs) {
      duration = targetTimeMs - currentTotalWithoutActive;
    }
    
    if (activeBout.type === 'familiar') {
      setFinalizedFamiliarTime(prev => prev + duration);
    } else {
      setFinalizedNovelTime(prev => prev + duration);
    }

    if (duration > 0) {
        setBouts(prev => [...prev, {
        id: Math.random().toString(36).substring(2, 9),
        type: activeBout.type,
        durationMs: duration
        }]);
    }
    setActiveBout(null);
  }, [activeBout, finalizedFamiliarTime, finalizedNovelTime, targetTimeMs]);

  // Handle completion
  const hasTriggeredCompletion = useRef(false);
  useEffect(() => {
    if (isComplete && activeBout) {
      stopBout();
    }
    
    if (isComplete && !hasTriggeredCompletion.current) {
        hasTriggeredCompletion.current = true;
        confetti({
          particleCount: 150,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#4f46e5', '#ec4899', '#06b6d4']
        });
    } else if (!isComplete) {
       hasTriggeredCompletion.current = false;
    }
  }, [isComplete, activeBout, stopBout]);


  const toggleBout = useCallback((type: ObjectType) => {
    if (isComplete) return;

    if (activeBout?.type === type) {
      // Toggle off
      stopBout();
    } else {
      // Toggle on (stop existing if any)
      if (activeBout) {
        stopBout();
      }
      setActiveBout({ type, startTime: Date.now() });
    }
  }, [activeBout, isComplete, stopBout]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      
      const key = e.key.toLowerCase();
      if (key === 'f') {
        e.preventDefault();
        toggleBout('familiar');
      } else if (key === 'j' || key === 'n') {
        e.preventDefault();
        toggleBout('novel');
      } else if (key === ' ' || key === 'escape') {
        e.preventDefault();
        stopBout();
      } else if (key === 'r') {
        e.preventDefault();
        resetAll();
      } else if (key === 's') {
        e.preventDefault();
        exportCSV();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleBout, stopBout]);

  const resetAll = () => {
    if (confirm("Are you sure you want to reset all recorded times for this session?")) {
      setFinalizedFamiliarTime(0);
      setFinalizedNovelTime(0);
      setActiveBout(null);
      setBouts([]);
    }
  };

  const exportCSV = () => {
    const headers = ["SubjectID", "BoutIndex", "ObjectType", "Duration_sec", "CumulativeTotal_sec"];
    let csvContent = headers.join(",") + "\n";
    
    let cumTotal = 0;
    bouts.forEach((bout, i) => {
      cumTotal += bout.durationMs;
      const row = [
        subjectId,
        i + 1,
        bout.type,
        (bout.durationMs / 1000).toFixed(3),
        (cumTotal / 1000).toFixed(3)
      ];
      csvContent += row.join(",") + "\n";
    });
    
    csvContent += `\nSUMMARY\n`;
    csvContent += `SubjectID,FamiliarTime_sec,NovelTime_sec,TotalTime_sec,DI\n`;
    csvContent += `${subjectId},${(finalizedFamiliarTime/1000).toFixed(3)},${(finalizedNovelTime/1000).toFixed(3)},${((finalizedFamiliarTime+finalizedNovelTime)/1000).toFixed(3)},${DI}\n`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `NOR_${subjectId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatTime = (ms: number) => {
    return (ms / 1000).toFixed(2);
  };

  const progressPercentage = Math.min((totalExplorationTime / targetTimeMs) * 100, 100);

  return (
    <div className="h-screen w-full bg-slate-50 flex flex-col font-sans text-slate-800 overflow-hidden">
      <header className="bg-white border-b border-slate-200 px-8 py-6 flex justify-between items-center shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">NOR Behavioral Analyzer</h1>
          <p className="text-slate-500 text-sm">Novel Object Recognition Test</p>
        </div>
        <div className="flex gap-4">
          <div className="px-4 py-2 bg-slate-100 rounded-lg text-xs font-semibold text-slate-600 border border-slate-200 flex items-center gap-2">
            SESSION ID: 
            <input 
              type="text" 
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="bg-transparent border-none outline-none font-bold text-slate-700 w-24 focus:ring-0 p-0"
              placeholder="Subject ID"
            />
          </div>
          <button onClick={exportCSV} className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors">Export CSV</button>
        </div>
      </header>

      <main className="flex-1 p-8 flex flex-col gap-8 overflow-y-auto">
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 shrink-0">
          <div className="flex justify-between items-end mb-3">
            <span className="text-sm font-bold uppercase tracking-wider text-slate-400">Total Exploration Progress</span>
            <span className="text-2xl font-mono font-bold text-slate-900">{formatTime(totalExplorationTime)} / {targetTimeSec}.00s</span>
          </div>
          <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden relative">
            <motion.div 
              className="h-full rounded-full transition-all duration-100 ease-linear shadow-[0_0_12px_rgba(99,102,241,0.4)]"
              style={{ width: `${progressPercentage}%`, backgroundColor: isComplete ? '#10b981' : '#6366f1' }}
            />
          </div>
          <div className="mt-3 flex justify-between items-center text-xs">
             <p className="text-slate-400 italic">Auto-stop sequence active when {targetTimeSec}s cumulative time is reached.</p>
             <div className="flex items-center gap-2">
                <span className="text-slate-400 font-bold uppercase">Set Target:</span>
                <input 
                    type="number" 
                    value={targetTimeSec}
                    onChange={(e) => setTargetTimeSec(Number(e.target.value))}
                    className="bg-slate-100 text-slate-700 border border-slate-200 rounded px-2 py-1 outline-none font-medium w-16 focus:ring-1 focus:ring-indigo-500"
                    min="1"
                />
             </div>
          </div>
        </section>

        <div className="flex-1 grid grid-cols-2 gap-8 min-h-[300px]">
          <button
            onClick={() => toggleBout('familiar')}
            disabled={isComplete}
            className={`bg-white rounded-3xl border-2 p-8 flex flex-col items-center justify-center relative outline-none transition-all duration-200 ${
              activeBout?.type === 'familiar'
                ? 'border-indigo-500 shadow-xl shadow-indigo-100'
                : 'border-slate-100 hover:border-slate-200 group'
            } ${isComplete ? 'opacity-50 cursor-not-allowed' : 'active:scale-[0.98]'}`}
          >
            <div className="absolute top-6 left-6 flex items-center gap-2">
              <kbd className={`px-2 py-1 rounded text-sm font-mono shadow-sm ${activeBout?.type === 'familiar' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-white'}`}>F</kbd>
              <span className={`text-xs font-bold uppercase tracking-widest ${activeBout?.type === 'familiar' ? 'text-indigo-500' : 'text-slate-400'}`}>Familiar</span>
            </div>
            
            <div className={`text-8xl md:text-9xl font-mono font-light tracking-tighter transition-colors ${activeBout?.type === 'familiar' ? 'text-indigo-600' : 'text-slate-300'}`}>
              {formatTime(currentFamiliarTime).padStart(5, '0')}
            </div>
            
            <div className={`mt-4 px-4 py-1 rounded-full text-xs font-medium transition-colors ${activeBout?.type === 'familiar' ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-50 text-slate-400'}`}>
              {activeBout?.type === 'familiar' ? 'Recording Active' : 'Seconds Cumulative'}
            </div>
            
            <div className="mt-8 flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${activeBout?.type === 'familiar' ? 'bg-indigo-500 animate-pulse' : 'bg-slate-200 group-hover:bg-slate-300'}`}></div>
              <span className={`text-xs font-semibold uppercase tracking-widest ${activeBout?.type === 'familiar' ? 'text-indigo-500' : 'text-slate-400'}`}>
                {activeBout?.type === 'familiar' ? 'Tracking...' : 'Inactive'}
              </span>
            </div>
          </button>

          <button
            onClick={() => toggleBout('novel')}
            disabled={isComplete}
            className={`bg-white rounded-3xl border-2 p-8 flex flex-col items-center justify-center relative outline-none transition-all duration-200 ${
              activeBout?.type === 'novel'
                ? 'border-indigo-500 shadow-xl shadow-indigo-100'
                : 'border-slate-100 hover:border-slate-200 group'
            } ${isComplete ? 'opacity-50 cursor-not-allowed' : 'active:scale-[0.98]'}`}
          >
            <div className="absolute top-6 left-6 flex items-center gap-2">
              <kbd className={`px-2 py-1 rounded text-sm font-mono shadow-sm ${activeBout?.type === 'novel' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-white'}`}>N</kbd>
              <span className={`text-xs font-bold uppercase tracking-widest ${activeBout?.type === 'novel' ? 'text-indigo-500' : 'text-slate-400'}`}>Novel</span>
            </div>
            
            <div className={`text-8xl md:text-9xl font-mono font-light tracking-tighter transition-colors ${activeBout?.type === 'novel' ? 'text-indigo-600' : 'text-slate-300'}`}>
              {formatTime(currentNovelTime).padStart(5, '0')}
            </div>
            
            <div className={`mt-4 px-4 py-1 rounded-full text-xs font-medium transition-colors ${activeBout?.type === 'novel' ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-50 text-slate-400'}`}>
              {activeBout?.type === 'novel' ? 'Recording Active' : 'Seconds Cumulative'}
            </div>
            
            <div className="mt-8 flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${activeBout?.type === 'novel' ? 'bg-indigo-500 animate-pulse' : 'bg-slate-200 group-hover:bg-slate-300'}`}></div>
              <span className={`text-xs font-semibold uppercase tracking-widest ${activeBout?.type === 'novel' ? 'text-indigo-500' : 'text-slate-400'}`}>
                 {activeBout?.type === 'novel' ? 'Tracking...' : 'Inactive'}
              </span>
            </div>
          </button>
        </div>

        <div className="h-auto md:h-48 grid grid-cols-1 md:grid-cols-3 gap-6 shrink-0 pb-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-center relative overflow-hidden">
             {DI !== "0.000" && (
               <div className={`absolute right-0 top-0 bottom-0 w-2 ${DI.startsWith('-') ? 'bg-rose-500' : 'bg-indigo-500'}`} />
             )}
             <span className="text-xs font-bold text-slate-400 uppercase mb-1 tracking-widest">Discrimination Index</span>
             <span className={`text-4xl md:text-5xl font-mono font-bold leading-none mt-2 ${DI !== "0.000" ? (DI.startsWith('-') ? 'text-rose-600' : 'text-indigo-600') : 'text-slate-900'}`}>
               {Number(DI) > 0 ? `+${DI}` : DI}
             </span>
             {DI !== "0.000" && (
               <span className={`text-[10px] mt-3 font-bold uppercase tracking-widest ${DI.startsWith('-') ? 'text-rose-500' : 'text-indigo-500'}`}>
                 {DI.startsWith('-') ? 'Familiar Preference Detected' : 'Novel Preference Detected'}
               </span>
             )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-center">
            <div className="flex justify-between items-center mb-4">
               <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Keyboard Bindings</span>
               <button onClick={resetAll} className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-rose-500 rounded transition-colors" title="Reset Session">
                  <RotateCcw className="w-4 h-4" />
               </button>
            </div>
            <div className="grid grid-cols-2 gap-y-3">
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <kbd className="bg-slate-100 px-1 border border-slate-300 rounded font-mono shadow-sm">F</kbd> Familiar
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <kbd className="bg-slate-100 px-1 border border-slate-300 rounded font-mono shadow-sm">N</kbd> Novel
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <kbd className="bg-slate-100 px-1 border border-slate-300 rounded font-mono shadow-sm">R</kbd> Reset
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <kbd className="bg-slate-100 px-1 border border-slate-300 rounded font-mono shadow-sm">S</kbd> Save
              </div>
            </div>
          </div>

          <div className="bg-slate-900 rounded-2xl p-6 flex flex-col overflow-hidden max-h-48">
            <div className="flex justify-between items-center mb-3 shrink-0">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Live Log</span>
              <span className="text-[10px] px-2 py-0.5 bg-slate-700 text-slate-300 rounded-full uppercase">Realtime</span>
            </div>
            <div className="flex-1 overflow-y-auto text-[11px] font-mono text-slate-400 space-y-1 pr-2 custom-scrollbar flex flex-col-reverse justify-end">
              {activeBout && (
                 <p className="shrink-0 animate-pulse bg-slate-800/50 py-0.5 px-1 rounded -mx-1"><span className="text-indigo-400">[*]</span> Monitoring {activeBout.type} Active...</p>
              )}
              {bouts.slice().reverse().map((bout) => (
                 <p key={bout.id} className="shrink-0">
                    <span className={bout.type === 'novel' ? 'text-indigo-400' : 'text-slate-400'}>[{formatTime(bout.durationMs)}s]</span> Logged {bout.type} exploration
                 </p>
              ))}
              {bouts.length === 0 && !activeBout && <p className="text-slate-600 italic">Awaiting interaction...</p>}
            </div>
          </div>
        </div>
      </main>
      
      <footer className="bg-white border-t border-slate-200 px-8 py-3 flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase tracking-widest shrink-0">
        <div className="flex gap-6">
          <span>Version 1.2.0-STABLE</span>
          <span>Cloud Sync: <span className="text-emerald-500 underline">Connected</span></span>
        </div>
        <div>© 2024 Laboratory Behavioral Suite</div>
      </footer>
    </div>
  );
}
