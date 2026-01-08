
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { TRIVIA_DATASET } from './constants';
import { TriviaItem, MatchResult } from './types';
import { GeminiService } from './services/geminiService';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'scan' | 'search'>('scan');
  const [searchResults, setSearchResults] = useState<TriviaItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedText, setScannedText] = useState<string | null>(null);
  const [matchedTrivia, setMatchedTrivia] = useState<TriviaItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const geminiRef = useRef<GeminiService>(new GeminiService());

  // Initialize camera
  useEffect(() => {
    if (activeTab === 'scan' && !isScanning) {
      startCamera();
    } else if (activeTab !== 'scan') {
      stopCamera();
    }
    return () => stopCamera();
  }, [activeTab]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera error:", err);
      setError("Unable to access camera. Please check permissions.");
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  const handleManualSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (q.trim().length > 1) {
      const filtered = TRIVIA_DATASET.filter(item => 
        item.question.toLowerCase().includes(q.toLowerCase()) ||
        item.answer.toLowerCase().includes(q.toLowerCase())
      );
      setSearchResults(filtered.slice(0, 10));
    } else {
      setSearchResults([]);
    }
  };

  const findBestMatch = (extractedText: string): TriviaItem | null => {
    if (!extractedText) return null;
    
    // Normalize and perform simple fuzzy match
    const normalizedTarget = extractedText.toLowerCase().replace(/[^a-z0-9]/g, '');
    
    let bestMatch: TriviaItem | null = null;
    let maxSimilarity = 0;

    for (const item of TRIVIA_DATASET) {
      const normalizedSource = item.question.toLowerCase().replace(/[^a-z0-9]/g, '');
      
      // Basic overlap check
      let matches = 0;
      const targetWords = normalizedTarget.split(' ');
      const sourceWords = normalizedSource.split(' ');
      
      sourceWords.forEach(word => {
        if (word.length > 3 && normalizedTarget.includes(word)) {
          matches++;
        }
      });

      const score = matches / Math.max(sourceWords.length, 1);
      
      if (score > maxSimilarity && score > 0.3) {
        maxSimilarity = score;
        bestMatch = item;
      }
    }

    return bestMatch;
  };

  const handleScan = async () => {
    if (!videoRef.current || !canvasRef.current || isScanning) return;

    setIsScanning(true);
    setError(null);
    setMatchedTrivia(null);

    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = canvas.toDataURL('image/png');
        
        const extracted = await geminiRef.current.extractTextFromImage(imageData);
        setScannedText(extracted);

        const match = findBestMatch(extracted);
        setMatchedTrivia(match);
        
        if (!match && extracted) {
          setError("No match found for: " + extracted);
        }
      }
    } catch (err) {
      console.error("Scan error:", err);
      setError("AI analysis failed. Please try again.");
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto bg-slate-900 shadow-2xl overflow-hidden relative">
      {/* Header */}
      <header className="p-6 bg-gradient-to-r from-blue-600 to-indigo-700 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
              <i className="fa-solid fa-futbol text-2xl text-white animate-pulse"></i>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tighter italic">FOOTY SCAN</h1>
          </div>
          <button 
            onClick={() => setActiveTab(activeTab === 'scan' ? 'search' : 'scan')}
            className="text-white hover:bg-white/10 px-3 py-2 rounded-full transition-colors"
          >
            <i className={`fa-solid ${activeTab === 'scan' ? 'fa-magnifying-glass' : 'fa-camera'} text-xl`}></i>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto">
        {activeTab === 'scan' ? (
          <div className="flex flex-col h-full">
            {/* Camera Viewport */}
            <div className="relative aspect-[3/4] bg-black overflow-hidden m-4 rounded-3xl border-4 border-slate-800 shadow-inner group">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted 
                className="w-full h-full object-cover grayscale-[20%]"
              />
              <canvas ref={canvasRef} className="hidden" />
              
              {/* Scan Overlay UI */}
              <div className="absolute inset-0 border-2 border-blue-500/30 rounded-2xl pointer-events-none">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 border-2 border-dashed border-blue-400/50 rounded-xl"></div>
                <div className="absolute top-1/2 left-0 w-full h-[1px] bg-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.5)] animate-[scan_2s_infinite]"></div>
              </div>

              {isScanning && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center space-y-4">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-blue-400 font-bold tracking-widest uppercase text-xs">Analyzing Image...</p>
                </div>
              )}
            </div>

            {/* Results Panel */}
            <div className="px-6 pb-24">
              {matchedTrivia ? (
                <div className="bg-gradient-to-br from-green-500/20 to-emerald-600/20 border border-green-500/30 rounded-2xl p-6 mb-4 animate-[fadeIn_0.5s_ease-out]">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="bg-green-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">Match Found</span>
                  </div>
                  <p className="text-slate-400 text-sm mb-1 italic">"{scannedText}"</p>
                  <h3 className="text-white font-bold text-lg leading-tight mb-4">{matchedTrivia.question}</h3>
                  <div className="bg-white/10 rounded-xl p-4 border border-white/5">
                    <p className="text-slate-400 text-xs uppercase font-bold tracking-widest mb-1">Official Answer</p>
                    <p className="text-green-400 text-3xl font-black">{matchedTrivia.answer}</p>
                  </div>
                </div>
              ) : error ? (
                <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 text-center">
                  <p className="text-red-400 text-sm font-medium">{error}</p>
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-slate-500 text-sm">Point the camera at a football question to see the magic happen.</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-6">
            <div className="relative mb-8">
              <i className="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"></i>
              <input 
                type="text" 
                placeholder="Type a player, team, or question..."
                className="w-full bg-slate-800 border border-slate-700 text-white rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-lg"
                value={searchQuery}
                onChange={handleManualSearch}
              />
            </div>

            <div className="space-y-4">
              {searchResults.length > 0 ? (
                searchResults.map((item, idx) => (
                  <div key={idx} className="bg-slate-800/50 hover:bg-slate-800 border border-slate-700 p-5 rounded-2xl transition-all group">
                    <h3 className="text-slate-300 font-medium leading-snug mb-3 group-hover:text-white transition-colors">{item.question}</h3>
                    <div className="bg-blue-600/20 text-blue-400 px-4 py-2 rounded-xl inline-block font-black tracking-tight">
                      {item.answer}
                    </div>
                  </div>
                ))
              ) : searchQuery ? (
                <div className="text-center py-20">
                  <i className="fa-regular fa-face-frown text-4xl text-slate-700 mb-4 block"></i>
                  <p className="text-slate-500">No matching trivia found.</p>
                </div>
              ) : (
                <div className="text-center py-20">
                  <p className="text-slate-600 uppercase text-xs font-bold tracking-[0.2em]">Start typing to search 100+ facts</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Floating Action Button (for Scan Tab) */}
      {activeTab === 'scan' && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 w-full max-w-md px-6 flex justify-center">
          <button 
            disabled={isScanning}
            onClick={handleScan}
            className={`
              w-20 h-20 rounded-full flex items-center justify-center shadow-2xl transition-all active:scale-95
              ${isScanning ? 'bg-slate-700 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-500 hover:shadow-blue-500/40'}
            `}
          >
            <div className={`w-16 h-16 border-4 border-white rounded-full flex items-center justify-center`}>
              <i className={`fa-solid ${isScanning ? 'fa-spinner fa-spin' : 'fa-camera-retro'} text-2xl text-white`}></i>
            </div>
          </button>
        </div>
      )}

      {/* Tab Bar Mobile Nav */}
      <nav className="bg-slate-800/80 backdrop-blur-md border-t border-slate-700 py-3 px-12 flex justify-around items-center">
        <button 
          onClick={() => setActiveTab('scan')}
          className={`flex flex-col items-center space-y-1 ${activeTab === 'scan' ? 'text-blue-500' : 'text-slate-500'}`}
        >
          <i className="fa-solid fa-expand text-xl"></i>
          <span className="text-[10px] font-bold uppercase tracking-widest">Scanner</span>
        </button>
        <button 
          onClick={() => setActiveTab('search')}
          className={`flex flex-col items-center space-y-1 ${activeTab === 'search' ? 'text-blue-500' : 'text-slate-500'}`}
        >
          <i className="fa-solid fa-list text-xl"></i>
          <span className="text-[10px] font-bold uppercase tracking-widest">Database</span>
        </button>
      </nav>

      <style>{`
        @keyframes scan {
          0% { top: 10%; opacity: 0; }
          50% { opacity: 1; }
          100% { top: 90%; opacity: 0; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default App;
