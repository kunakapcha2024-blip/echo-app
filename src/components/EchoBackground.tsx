import { useEffect, useState, useRef, useMemo, MutableRefObject, useCallback } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useAnimationFrame, useTransform } from "motion/react";
import { EchoPost, GRADIENTS, FONTS, AnimationStyle, COUNTRIES } from "../types";
import { cn } from "../lib/utils";
import { GlobeAnimation } from "./GlobeAnimation";

interface EchoBackgroundProps {
  posts: EchoPost[];
  echoIsPaused: boolean;
  animationStyle: AnimationStyle;
  isWaveActive?: boolean;
  isDark: boolean;
}

function getSeed(id: string | number) {
  const str = String(id);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

function seededValues(id: string | number) {
  const seed = getSeed(id);
  const r = (n: number) => ((seed * n) % 1000) / 1000;
  return {
    x: r(123) * 86 + 7,
    duration: r(456) * 20 + 35,
    delay: r(789) * -80,
    rotation: r(321) * 10 - 5,
    opacity: r(654) * 0.2 + 0.5
  };
}

export function EchoBackground({ posts, echoIsPaused, animationStyle, isWaveActive, isDark }: EchoBackgroundProps) {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        mouseX.set(e.touches[0].clientX);
        mouseY.set(e.touches[0].clientY);
      }
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("touchmove", handleTouchMove as any, { passive: true });
    window.addEventListener("touchstart", handleTouchMove as any, { passive: true });
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("touchmove", handleTouchMove as any);
      window.removeEventListener("touchstart", handleTouchMove as any);
    };
  }, [mouseX, mouseY]);

  const visualEchoes = useMemo(() => {
    if (posts.length === 0) return [];

    const isMobile = window.innerWidth < 768;
    const isTablet = window.innerWidth >= 768 && window.innerWidth < 1024;
    const fontScale = isMobile ? 0.6 : (isTablet ? 0.8 : 1);

    return posts.slice(-40).map((post, i) => {
      const charCount = post.text.length;
      const baseFontSize = Math.max(12, Math.min(32, 40 - charCount * 0.2));
      const fontSize = baseFontSize * fontScale;
      
      const seeded = seededValues(post.id);
      
      return {
        ...post,
        x: seeded.x,
        duration: seeded.duration,
        delay: seeded.delay, 
        rotation: seeded.rotation,
        opacity: seeded.opacity,
        fontSize,
        visualColor: post.color || GRADIENTS[i % GRADIENTS.length].class,
        visualFont: post.fontFamily || FONTS[i % FONTS.length]
      };
    });
  }, [posts]);

  return (
    <div className={cn("fixed inset-0 overflow-hidden select-none z-0", animationStyle === 'globe' ? "pointer-events-auto" : "pointer-events-none")}>
      {/* Shockwave Visual */}
      <AnimatePresence>
        {isWaveActive && (
          <motion.div 
            initial={{ scale: 0, opacity: 0.5, border: "2px solid white" }}
            animate={{ scale: 4, opacity: 0, border: "0px solid white" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[50vh] h-[50vh] rounded-full z-10 pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* Empty State message */}
      {posts.length === 0 && animationStyle !== 'globe' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-10">
          <span className="text-[10px] font-black uppercase tracking-[1em]">The void is silent</span>
        </div>
      )}

      {/* Globe Animation */}
      <GlobeAnimation 
        posts={posts} 
        echoIsPaused={echoIsPaused} 
        isDark={isDark} 
        isActive={animationStyle === 'globe'} 
      />

      {/* Wormhole Center Visual */}
      <AnimatePresence>
        {(animationStyle === 'vortex' || animationStyle === 'globe') && (
          <motion.div 
            initial={{ scale: 0, opacity: 0 }}
            animate={{ 
              scale: animationStyle === 'globe' ? 1.5 : 1, 
              opacity: animationStyle === 'globe' ? 0 : 1 
            }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-0 pointer-events-none"
          >
            {/* Deep Layers */}
            <div className="absolute inset-0 w-[80vh] h-[80vh] m-auto rounded-full bg-gradient-to-tr from-zinc-950 via-zinc-900 to-black blur-[100px] opacity-60" />
            
            {/* Rotating Rings */}
            <div className="absolute inset-0 w-96 h-96 m-auto rounded-full border border-white/5 animate-spin-slow opacity-10" />
            <div className="absolute inset-0 w-80 h-80 m-auto rounded-full border border-zinc-500/10 animate-spin-slow-reverse opacity-10" />
            <div className="absolute inset-0 w-64 h-64 m-auto rounded-full border border-white/5 animate-spin-slow opacity-20" />
            
            {/* The Core */}
            <div className="w-64 h-64 rounded-full bg-gradient-to-tr from-zinc-900 via-zinc-800 to-zinc-900 blur-3xl opacity-40 wormhole-element" />
            <div className="absolute inset-0 w-32 h-32 m-auto rounded-full border border-white/5 animate-spin-slow opacity-20" />
            <div className="absolute inset-0 w-16 h-16 m-auto rounded-full bg-black shadow-[0_0_80px_rgba(255,255,255,0.15)] flex items-center justify-center">
               <div className="w-1 h-1 bg-white rounded-full blur-[1px] animate-pulse" />
            </div>
            
            {/* Particles/Dust around the core (visual only) */}
            <div className="absolute inset-0 w-full h-full pointer-events-none opacity-20 flex items-center justify-center">
              <div className="w-full h-full border border-white/5 rounded-full scale-150 blur-sm animate-pulse" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Connection Lines Component */}
      {animationStyle !== 'drift' && animationStyle !== 'globe' && !echoIsPaused && (
        <Connections itemRefs={itemRefs} echoes={visualEchoes} isWaveActive={isWaveActive} animationStyle={animationStyle} />
      )}

      {visualEchoes.map((echo) => (
        animationStyle !== 'globe' && (
          <EchoItem 
            key={echo.id} 
            echo={echo} 
            mouseX={mouseX}
            mouseY={mouseY}
            echoIsPaused={echoIsPaused}
            isWaveActive={isWaveActive || false}
            animationStyle={animationStyle}
            onRef={(el: HTMLDivElement | null) => {
              if (el) itemRefs.current.set(echo.id, el);
              else itemRefs.current.delete(echo.id);
            }}
          />
        )
      ))}
    </div>
  );
}

/**
 * Optimized Connections component using requestAnimationFrame and direct ref access
 */
function Connections({ 
  itemRefs, 
  echoes, 
  isWaveActive,
  animationStyle
}: { 
  itemRefs: MutableRefObject<Map<string, HTMLDivElement>>,
  echoes: any[],
  isWaveActive?: boolean,
  animationStyle: AnimationStyle
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Pre-calculate groups to avoid doing it in the draw loop
  const groupedEchoes = useMemo(() => {
    const groups = new Map<string, { id: string, color: string }[]>();
    echoes.forEach((echo, i) => {
      if (!groups.has(echo.country)) {
        groups.set(echo.country, []);
      }
      const countryData = COUNTRIES.find(c => c.name === echo.country);
      const color = countryData?.color || "#888";
      groups.get(echo.country)!.push({ id: echo.id, color });
    });
    return groups;
  }, [echoes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId: number;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;

      groupedEchoes.forEach((echoList) => {
        const positions = echoList.map(item => {
          const el = itemRefs.current.get(item.id);
          if (!el) return null;
          
          // Optimization: use offsetLeft/offsetTop if possible or simple pos tracking
          // For now just optimized getBoundingClientRect calls by caching if we had state,
          // but canvas is already in RAF so we just need to keep it light.
          const flagEl = el.querySelector('.country-flag');
          if (!flagEl) return null;
          const rect = flagEl.getBoundingClientRect();
          return { 
            x: rect.left + rect.width / 2, 
            y: rect.top + rect.height / 2,
            color: item.color
          };
        }).filter(Boolean) as { x: number, y: number, color: string }[];

        if (positions.length === 0) return;

        positions.sort((a, b) => a.y - b.y);

        ctx.lineWidth = 0.8;
        ctx.lineCap = 'round';
        ctx.globalAlpha = isWaveActive ? 0.2 : (animationStyle === 'vortex' ? 0.3 : 0.5);

        if (animationStyle === 'vortex') {
          // In vortex mode, connect each post to the center
          positions.forEach(pos => {
            ctx.beginPath();
            ctx.strokeStyle = pos.color;
            ctx.moveTo(pos.x, pos.y);
            ctx.lineTo(centerX, centerY);
            ctx.stroke();
          });
        } else {
          // Standard connection between consecutive posts
          for (let i = 0; i < positions.length - 1; i++) {
            ctx.beginPath();
            ctx.strokeStyle = positions[i].color;
            ctx.moveTo(positions[i].x, positions[i].y);
            ctx.lineTo(positions[i + 1].x, positions[i + 1].y);
            ctx.stroke();
          }
        }
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [groupedEchoes, isWaveActive, itemRefs, animationStyle]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-0" />;
}

interface EchoItemProps {
  key?: string | number;
  echo: any;
  mouseX: any;
  mouseY: any;
  echoIsPaused: boolean;
  isWaveActive?: boolean;
  animationStyle: AnimationStyle;
  onRef?: (el: HTMLDivElement | null) => void;
}

function EchoItem({
  echo,
  mouseX,
  mouseY,
  echoIsPaused,
  isWaveActive,
  animationStyle,
  onRef,
}: EchoItemProps) {
  const ref = useRef<HTMLDivElement>(null);
  
  // High-perf movement tracking without state
  const driftRef = useRef(0);
  const velXRef = useRef((Math.random() - 0.5) * 0.4);
  const [loopCount, setLoopCount] = useState(0);

  // Re-calculate visual properties that change per loop
  const visualProps = useMemo(() => {
    const loopSeed = getSeed(String(echo.id) + loopCount);
    const r = (n: number) => ((loopSeed * n) % 1000) / 1000;
    
    return {
      x: r(123) * 86 + 7,
      rotation: r(321) * 10 - 5,
      opacity: r(654) * 0.2 + 0.5,
      visualColor: GRADIENTS[loopSeed % GRADIENTS.length].class,
      visualFont: FONTS[loopSeed % FONTS.length],
      sizeMod: 0.8 + r(777) * 0.4
    };
  }, [echo.id, loopCount]);

  // For vortex animation, we need a stable start angle based on the seeded x position
  const startAngle = useMemo(() => `${(visualProps.x / 100) * 360}deg`, [visualProps.x]);

  // Use motion values for offset to avoid re-renders
  const springX = useSpring(0, { damping: 35, stiffness: 45 });
  const springY = useSpring(0, { damping: 35, stiffness: 45 });
  const driftX = useMotionValue(0);

  // Stability for onRef
  useEffect(() => {
    const currentRef = ref.current;
    if (currentRef) {
      onRef?.(currentRef);
    }
    return () => onRef?.(null);
  }, [onRef]);

  // Update mouse offset via MotionValues to bypass React render cycle
  useEffect(() => {
    const unsubX = mouseX.on("change", (val: number) => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const dx = val - centerX;
      const dy = mouseY.get() - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const range = 300;
      
      if (dist < range && dist > 0) {
        const power = Math.pow((range - dist) / range, 1.2);
        springX.set(-(dx / dist) * 60 * power);
      } else {
        springX.set(0);
      }
    });

    const unsubY = mouseY.on("change", (val: number) => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const dx = mouseX.get() - centerX;
      const dy = val - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const range = 300;
      
      if (dist < range && dist > 0) {
        const power = Math.pow((range - dist) / range, 1.2);
        springY.set(-(dy / dist) * 60 * power);
      } else {
        springY.set(0);
      }
    });

    return () => {
      unsubX();
      unsubY();
    };
  }, [mouseX, mouseY, springX, springY]);

  // Handle drift & collision in a single optimized loop
  useAnimationFrame((time) => {
    if (echoIsPaused) return;

    // Collision check (throttle roughly to every 10 frames)
    if (Math.round(time / 16) % 10 === 0 && ref.current) {
        const rect = ref.current.getBoundingClientRect();
        const winWidth = window.innerWidth;
        if (rect.width > 0 && rect.width < winWidth) {
          if (rect.left < 20 && velXRef.current < 0) {
            velXRef.current = Math.abs(velXRef.current);
          } else if (rect.right > winWidth - 20 && velXRef.current > 0) {
            velXRef.current = -Math.abs(velXRef.current);
          }
        }
    }

    driftRef.current += velXRef.current;
    driftX.set(driftRef.current);
  });

  // Derived transforms that combine both movement sources
  const combinedX = useTransform([springX, driftX], ([sx, dx]: any) => sx + dx);
  const combinedRotate = useTransform(combinedX, (cx) => visualProps.rotation + (cx * 0.05));

  const handleIteration = () => {
    setLoopCount(prev => prev + 1);
    // Reset drift when looping to start fresh at new positions
    driftRef.current = 0;
    driftX.set(0);
  };

  const getAnimationStyleClass = () => {
    if (animationStyle === 'vortex') return "echo-vortex-animation";
    return "echo-drift-animation";
  };

  const getItemStyles = () => {
    const baseStyle: any = {
      fontSize: `${echo.fontSize * visualProps.sizeMod}px`,
      // @ts-ignore
      "--drift-duration": `${animationStyle === 'vortex' ? echo.duration * 4.0 : echo.duration}s`,
      // @ts-ignore
      "--drift-delay": `${echo.delay}s`,
      // @ts-ignore
      "--vortex-start-angle": startAngle,
      animationPlayState: echoIsPaused ? 'paused' : 'running',
      WebkitAnimationPlayState: echoIsPaused ? 'paused' : 'running',
      willChange: 'transform, opacity',
      backfaceVisibility: 'hidden',
      WebkitBackfaceVisibility: 'hidden',
    };

    if (animationStyle === 'vortex') {
      return { ...baseStyle, left: '50%' };
    }
    
    return { ...baseStyle, left: `${visualProps.x}%` };
  };

  return (
    <div 
      onAnimationIteration={handleIteration}
      className={cn(
        "absolute",
        getAnimationStyleClass(),
        echoIsPaused ? "pointer-events-auto cursor-help z-40" : "pointer-events-none z-0"
      )}
      style={getItemStyles()}
    >
      <motion.div
        ref={ref}
        style={{ 
          x: combinedX,
          y: springY,
          rotate: combinedRotate
        }}
        animate={{ 
          opacity: isWaveActive ? visualProps.opacity * 0.3 : (echoIsPaused ? Math.min(1, visualProps.opacity + 0.3) : visualProps.opacity),
          scale: isWaveActive ? 0.7 : 1,
          filter: isWaveActive ? "blur(4px)" : "blur(0px)",
        }}
        transition={{
          opacity: { duration: 0.5 },
          scale: { duration: 1, ease: "easeOut" },
          filter: { duration: 1 }
        }}
        className={cn(
          "whitespace-pre-wrap max-w-[200px] md:max-w-sm tracking-tighter",
          visualProps.visualFont
        )}
      >
        <div className={cn(
          "transition-colors duration-1000 drop-shadow-md flex items-center flex-wrap gap-x-1",
          visualProps.visualColor,
          echo.isCensored && "blur-[2px] select-none opacity-40 grayscale"
        )}>
          {echo.countryCode ? (
            <img 
              src={`https://flagcdn.com/w40/${echo.countryCode.toLowerCase()}.png`}
              style={{ width: '0.8em', verticalAlign: 'baseline' }}
              alt={`${echo.country} flag`}
              className="country-flag inline-block rounded-[1px] shadow-sm mr-2 mb-0.5"
            />
          ) : echo.country && (
            <span className="country-flag mr-2 text-[0.35em] uppercase opacity-50 font-bold">{echo.country}</span>
          )}
          
          <span className="leading-tight">
            {echo.text}
          </span>
        </div>
      </motion.div>
    </div>
  );
}
