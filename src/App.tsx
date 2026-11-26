/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Maximize, Minimize, ChevronLeft, ChevronRight, X } from "lucide-react";
import { EchoBackground } from "./components/EchoBackground";
import { EchoInput } from "./components/EchoInput";
import { EchoPost, CONTINENTS, COUNTRIES, AnimationStyle } from "./types";
import { cn, filterProfanity } from "./lib/utils";
import { db, auth } from "./lib/firebase";
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc,
  limit
} from "firebase/firestore";

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

type FilterType = 'World' | 'Continent' | 'Country' | 'Auto';

export default function App() {
  const [posts, setPosts] = useState<EchoPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isJoined, setIsJoined] = useState(false);
  const [flyingPost, setFlyingPost] = useState<Partial<EchoPost> | null>(null);
  const [isDark, setIsDark] = useState(true);
  const [echoIsPaused, setEchoIsPaused] = useState(false);
  const [animationStyle, setAnimationStyle] = useState<AnimationStyle>('drift');
  const [isWaveActive, setIsWaveActive] = useState(false);

  const [activeModal, setActiveModal] = useState<'about' | 'rules' | null>(null);
  const [isIdle, setIsIdle] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const doc = document as any;
      const isFs = !!(
        doc.fullscreenElement || 
        doc.webkitFullscreenElement || 
        doc.webkitIsFullScreen ||
        doc.mozFullScreenElement || 
        doc.msFullscreenElement
      );
      setIsFullscreen(isFs);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const toggleFullScreen = async () => {
    try {
      const doc = document as any;
      const el = document.documentElement as any;
      
      const isCurrentlyFullScreen = !!(
        doc.fullscreenElement || 
        doc.webkitFullscreenElement || 
        doc.mozFullScreenElement || 
        doc.msFullscreenElement
      );

      if (!isCurrentlyFullScreen) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        } else if (el.webkitRequestFullScreen) {
          await el.webkitRequestFullScreen();
        } else if (el.mozRequestFullScreen) {
          await el.mozRequestFullScreen();
        } else if (el.msRequestFullscreen) {
          await el.msRequestFullscreen();
        }
      } else {
        const exit = (document.exitFullscreen || doc.webkitExitFullscreen || doc.webkitCancelFullScreen || doc.mozCancelFullScreen || doc.msExitFullscreen);
        if (exit) {
          await exit.call(document);
        }
      }
    } catch (err) {
      console.warn("Fullscreen toggle failed:", err);
    }
  };

  useEffect(() => {
    let timeoutId: number;

    const handleActivity = () => {
      setIsIdle(false);
      clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => setIsIdle(true), 5000);
    };

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('mousedown', handleActivity);
    window.addEventListener('touchstart', handleActivity);

    handleActivity(); // Initialize timeout

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    // Add dark class to html for tailwind dark mode
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const path = 'echoes';
    const q = query(
      collection(db, path),
      orderBy("createdAt", "desc"),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setIsLoading(false);
      const now = Date.now();
      const newPosts: EchoPost[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        const echo = { ...data, id: doc.id } as EchoPost;
        
        // Filter out censored posts older than 24h
        const age = now - echo.createdAt;
        if (echo.isCensored && age > 24 * 60 * 60 * 1000) {
          return;
        }
        // Filter out posts older than 3 days manually to avoid needing a complex index
        if (age > 3 * 24 * 60 * 60 * 1000) {
          return;
        }
        newPosts.push(echo);
      });
      // Sort asc for the background feed display logic that expects newer at the end
      setPosts(newPosts.sort((a, b) => a.createdAt - b.createdAt));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });

    return () => unsubscribe();
  }, []);

  const handlePost = async (text: string, color: string, country: string, countryFlag: string, countryCode: string, continent: string, fontFamily: string) => {
    const { filtered, isCensored } = filterProfanity(text);
    
    // Trigger the "flying" animation locally
    setFlyingPost({ text: filtered, color, country, countryFlag, countryCode, continent, fontFamily, isCensored });
    
    // Trigger visual wave
    setIsWaveActive(true);
    setTimeout(() => setIsWaveActive(false), 2000);
    
    // Delay the actual firestore add slightly to match the animation feel
    setTimeout(async () => {
      const path = 'echoes';
      try {
        await addDoc(collection(db, path), {
          text: filtered,
          color,
          country,
          countryFlag,
          countryCode,
          continent,
          fontFamily,
          isCensored,
          createdAt: Date.now()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      setFlyingPost(null);
    }, 1000);
  };

  return (
    <div 
      className={cn(
        "relative min-h-screen w-full flex flex-col font-typewriter overflow-hidden no-scrollbar transition-colors duration-500",
        isDark ? "bg-[#0A0A0A] text-zinc-100" : "bg-zinc-100 text-zinc-950"
      )}
    >
      {/* Background Echo Feed */}
      <EchoBackground posts={posts} echoIsPaused={echoIsPaused} animationStyle={animationStyle} isWaveActive={isWaveActive} isDark={isDark} />

      {/* Loading Indicator */}
      {isLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            className="text-[9px] font-black uppercase tracking-[0.5em] text-zinc-500 animate-pulse"
          >
            Connecting to the void...
          </motion.div>
        </div>
      )}

      {/* Flying Post Animation */}
      <AnimatePresence>
        {flyingPost && (
          <motion.div
            initial={{ y: 0, opacity: 0, scale: 0.9 }}
            animate={{ y: -150, opacity: 1, scale: 1 }}
            exit={{ y: -200, opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.8, ease: "circOut" }}
            className={cn(
              "fixed left-1/2 -translate-x-1/2 bottom-[160px] md:bottom-[120px] z-50 pointer-events-none px-4 py-1.5 whitespace-pre-wrap w-auto max-w-[280px] md:max-w-sm text-center font-bold text-xs md:text-sm",
              flyingPost.color,
              flyingPost.fontFamily,
              isDark ? "text-white" : "text-black"
            )}
          >
            <div className="flex items-center gap-2">
              <div className="flex items-center">
                {flyingPost.countryCode ? (
                  <img 
                    src={`https://flagcdn.com/w40/${flyingPost.countryCode.toLowerCase()}.png`}
                    width="14"
                    alt={`${flyingPost.country} flag`}
                    className="rounded-[1px] shadow-sm mr-1.5"
                  />
                ) : (
                  <span className="text-[5px] uppercase tracking-widest opacity-60 font-sans mr-1.5">{flyingPost.country}</span>
                )}
              </div>
              <div className="leading-tight font-sans">{flyingPost.text}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <motion.header 
        animate={{ 
          y: (isFullscreen && isIdle) ? -100 : 0,
          opacity: (isFullscreen && isIdle) ? 0 : 1
        }}
        transition={{ duration: 0.5, ease: "easeInOut" }}
        className={cn(
          "relative z-20 flex justify-between items-center px-6 md:px-10 py-6 md:py-4 border-b transition-colors",
          isDark ? "border-white/10 bg-[#0A0A0A]/80" : "border-black/20 bg-zinc-200/80"
        )}
      >
        <div className="flex items-center gap-4">
          <div className={cn("w-2 h-2 md:w-3 md:h-3 rounded-full animate-pulse transition-colors", isDark ? "bg-white" : "bg-black shadow-[0_0_10px_rgba(0,0,0,0.5)]")}></div>
          <h1 className="text-[10px] md:text-xs font-bold uppercase tracking-[0.4em]">Public Echo Chamber</h1>
        </div>
        <div className="flex items-center gap-4 md:gap-8">
          <button 
            id="fullscreen-toggle"
            onClick={(e) => {
              e.stopPropagation();
              toggleFullScreen();
            }}
            className={cn(
              "p-2 border transition-all text-[10px] font-black uppercase tracking-widest flex items-center justify-center min-w-[40px] z-50 cursor-pointer",
              isDark 
                ? "border-white/40 text-white hover:bg-white/10 shadow-[2px_2px_0_rgba(255,255,255,0.2)]" 
                : "border-black/20 text-black hover:bg-black/10 shadow-[2px_2px_0_rgba(0,0,0,0.1)] focus:bg-zinc-300"
            )}
            title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          >
            {isFullscreen ? (
              <Minimize size={16} className="pointer-events-none" />
            ) : (
              <Maximize size={16} className="pointer-events-none" />
            )}
          </button>
          <button 
            onClick={() => setEchoIsPaused(!echoIsPaused)}
            className={cn(
              "p-2 border transition-all text-[10px] font-black uppercase tracking-widest",
              isDark 
                ? "border-white/40 text-white hover:bg-white/10 shadow-[2px_2px_0_rgba(255,255,255,0.2)]" 
                : "border-black/20 text-black hover:bg-black/10 shadow-[2px_2px_0_rgba(0,0,0,0.1)] focus:bg-zinc-300",
              echoIsPaused && (isDark ? "bg-white text-black" : "bg-black text-white")
            )}
            id="pause-button"
          >
            {echoIsPaused ? "Resume" : "Pause"}
          </button>
          <button 
            onClick={() => setIsDark(!isDark)}
            className={cn(
              "p-2 border transition-all text-[10px] font-black uppercase tracking-widest",
              isDark 
                ? "border-white/40 text-white hover:bg-white/10 shadow-[2px_2px_0_rgba(255,255,255,0.2)]" 
                : "border-black/20 text-black hover:bg-black/10 shadow-[2px_2px_0_rgba(0,0,0,0.1)] focus:bg-zinc-300"
            )}
            id="theme-toggle"
          >
            {isDark ? "Dark Mono" : "Light Mono"}
          </button>
          <nav className="flex gap-4 md:gap-8 text-[10px] font-bold uppercase tracking-widest opacity-60">
            <span 
              onClick={() => setActiveModal('about')}
              className="hover:opacity-100 cursor-pointer transition-opacity"
            >
              About
            </span>
            <span 
              onClick={() => setActiveModal('rules')}
              className="hover:opacity-100 cursor-pointer transition-opacity"
            >
              Rules
            </span>
          </nav>
        </div>
      </motion.header>

      {/* Main UI */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-8 md:p-12 pointer-events-none">
        {/* Animation Toggle Buttons - Minimal Style */}
        {isJoined && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: isIdle ? 0 : 0.4 }}
            whileHover={{ opacity: 0.8 }}
            className="fixed bottom-32 md:bottom-24 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-24 pointer-events-none"
          >
            <button 
              onClick={() => {
                const styles: AnimationStyle[] = ['drift', 'connections', 'vortex', 'globe'];
                const currentIndex = styles.indexOf(animationStyle);
                const nextIndex = (currentIndex - 1 + styles.length) % styles.length;
                setAnimationStyle(styles[nextIndex]);
              }}
              className="p-3 transition-all hover:scale-150 active:scale-95 text-zinc-500 hover:text-white pointer-events-auto"
            >
              <ChevronLeft size={24} strokeWidth={3} />
            </button>
            <button 
              onClick={() => {
                const styles: AnimationStyle[] = ['drift', 'connections', 'vortex', 'globe'];
                const currentIndex = styles.indexOf(animationStyle);
                const nextIndex = (currentIndex + 1) % styles.length;
                setAnimationStyle(styles[nextIndex]);
              }}
              className="p-3 transition-all hover:scale-150 active:scale-95 text-zinc-500 hover:text-white pointer-events-auto"
            >
              <ChevronRight size={24} strokeWidth={3} />
            </button>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {!isJoined ? (
            <motion.div
              key="intro"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex flex-col items-center text-center gap-10"
            >
              <h1 className={cn(
                "text-8xl md:text-[10rem] font-black tracking-tighter leading-none transition-colors font-sans",
                isDark ? "text-white" : "text-black"
              )}>
                ECHOES
              </h1>
              <p className={cn(
                "max-w-sm mx-auto text-[9px] font-bold uppercase tracking-[0.4em] leading-relaxed text-center",
                isDark ? "text-zinc-400 opacity-60" : "text-zinc-900 opacity-100"
              )}>
                [ ANONYMOUS SPACE ]<br />
                Thoughts drift and fade after 3 days.<br />
                Shared in real-time with everyone.
              </p>
              <button
                onClick={() => setIsJoined(true)}
                className={cn(
                  "mt-6 px-14 py-4 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 border pointer-events-auto",
                  isDark 
                    ? "bg-white text-black border-white hover:bg-zinc-200 shadow-[8px_8px_0_rgba(255,255,255,0.1)]" 
                    : "bg-black text-white border-black hover:bg-zinc-900 shadow-[8px_8px_0_rgba(0,0,0,0.1)]"
                )}
                id="enter-button"
              >
                Enter the Void
              </button>
            </motion.div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center pointer-events-none">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ 
                  opacity: isIdle ? 0 : 1, 
                  y: isIdle ? 20 : 0,
                  pointerEvents: isIdle ? 'none' : 'auto'
                }}
                className="mt-auto w-full max-w-2xl mx-auto space-y-6 pointer-events-auto"
              >
                <EchoInput onPost={handlePost} />
                <div className="flex justify-between px-4 pb-12 overflow-hidden pointer-events-none">
                  <div className={cn("text-[8px] font-bold uppercase tracking-widest", isDark ? "text-zinc-500" : "text-zinc-400")}>
                    [ LIVE_ECHOES: {posts.length} ]
                  </div>
                  <div className={cn("text-[8px] font-bold uppercase tracking-widest text-right", isDark ? "text-zinc-500" : "text-zinc-400")}>
                    [ CONTINUOUS FEED ]
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Info Modals */}
        <AnimatePresence>
          {activeModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveModal(null)}
              className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-[#0A0A0A]/95 pointer-events-auto"
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "max-w-[320px] w-full p-8 border relative font-sans",
                  isDark ? "bg-black border-white/20 text-white shadow-[0_0_50px_rgba(255,255,255,0.05)]" : "bg-white border-black/20 text-black shadow-xl"
                )}
              >
                <button 
                  onClick={() => setActiveModal(null)}
                  className="absolute top-4 right-4 p-2 opacity-50 hover:opacity-100 transition-opacity flex items-center justify-center"
                >
                  <X size={20} />
                </button>

                <h2 className="text-[9px] font-black uppercase tracking-[0.4em] mb-6 opacity-30 font-display">
                  {activeModal === 'about' ? 'Identity' : 'Directives'}
                </h2>
                
                <p className="text-base md:text-lg font-bold leading-relaxed tracking-tight font-typewriter">
                  {activeModal === 'about' && (
                    <>Made by Kunakapcha + Google ai Studio. All Rights Reserved.</>
                  )}
                  {activeModal === 'rules' && (
                    <>break the rules.</>
                  )}
                </p>

                <div className="mt-10 pt-6 border-t border-current/10">
                  <button 
                    onClick={() => setActiveModal(null)}
                    className={cn(
                      "w-full py-3.5 text-[9px] font-black uppercase tracking-[0.3em] border transition-all font-sans",
                      isDark ? "border-white hover:bg-white hover:text-black" : "border-black hover:bg-black hover:text-white"
                    )}
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <motion.footer 
        animate={{ 
          y: (isFullscreen && isIdle) ? 100 : 0,
          opacity: (isFullscreen && isIdle) ? 0 : 1
        }}
        transition={{ duration: 0.5, ease: "easeInOut" }}
        className={cn(
          "relative z-20 px-6 md:px-10 py-6 border-t font-bold uppercase tracking-[0.2em] text-[9px] transition-colors",
          isDark ? "border-white/10 bg-[#0A0A0A]/80 text-white/40" : "border-black/20 bg-zinc-200/80 text-black/60"
        )}
      >
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex gap-6">
            <span>Terms of Anonymity</span>
            <span>{isDark ? "Dark" : "Light"} MODE</span>
          </div>
          <div className="text-center md:text-right opacity-60 font-typewriter">
            © 2026 KUNAKAPCHA — ALL POSTS ARE TEMPORARY
          </div>
        </div>
      </motion.footer>
    </div>
  );
}
