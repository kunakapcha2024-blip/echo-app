import { useState, useRef, KeyboardEvent, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { MoreHorizontal, X, Search } from "lucide-react";
import { cn, filterProfanity } from "../lib/utils";
import { GRADIENTS, COUNTRIES, FONTS, FONTS_DEVANAGARI } from "../types";

interface EchoInputProps {
  onPost: (text: string, color: string, country: string, countryFlag: string, countryCode: string, continent: string, fontFamily: string) => void;
}

export function EchoInput({ onPost }: EchoInputProps) {
  const [text, setText] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[14]); // Default to US or similar
  const [search, setSearch] = useState("");
  const [isDetecting, setIsDetecting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const detectCountry = async () => {
    setIsDetecting(true);
    try {
      const response = await fetch("https://ipapi.co/json/");
      const data = await response.json();
      if (data.country_name) {
        const matchedCountry = COUNTRIES.find(c => 
          c.name.toLowerCase() === data.country_name.toLowerCase()
        );
        if (matchedCountry) {
          setSelectedCountry(matchedCountry);
        }
      }
    } catch (error) {
      // Fallback to timezone-based continent detection if IP detection fails
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const continent = tz.split('/')[0];
        const fallbackMap: Record<string, string> = {
          'America': 'United States',
          'Europe': 'United Kingdom',
          'Asia': 'Japan',
          'Africa': 'Nigeria',
          'Australia': 'Australia',
          'Pacific': 'Australia'
        };
        const fallbackName = fallbackMap[continent] || 'United States';
        const fallback = COUNTRIES.find(c => c.name === fallbackName) || COUNTRIES[0];
        setSelectedCountry(fallback);
      } catch (e) {
        // Ultimate fallback
      }
    } finally {
      setIsDetecting(false);
    }
  };

  useEffect(() => {
    detectCountry();
  }, []);

  const handlePost = () => {
    if (!text.trim() || text.length > 2000) return;
    
    // Filter profanity
    const { filtered: filteredText, isCensored } = filterProfanity(text);
    
    // Detect Devanagari characters
    const hasDevanagari = /[\u0900-\u097F]/.test(filteredText);
    
    // Randomize color and font
    const randomColor = GRADIENTS[Math.floor(Math.random() * GRADIENTS.length)];
    
    // If Devanagari is detected, use Devanagari fonts mixed with regular fonts
    const fontPool = hasDevanagari ? [...FONTS_DEVANAGARI, ...FONTS] : FONTS;
    const randomFont = fontPool[Math.floor(Math.random() * fontPool.length)];
    
    onPost(text, randomColor.class, selectedCountry.name, selectedCountry.flag, selectedCountry.code, selectedCountry.continent, randomFont);
    setText("");
    setShowOptions(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handlePost();
    }
  };

  const wordCount = [...text].length;
  const isOverLimit = wordCount > 300;

  const filteredCountries = COUNTRIES.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) || 
    c.continent.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-full flex flex-col gap-4 max-w-2xl mx-auto z-[60]">
      <AnimatePresence>
        {showOptions && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="p-4 bg-zinc-100 dark:bg-[#2d2d2d] border-2 border-black flex flex-col gap-4 shadow-[12px_12px_0_rgba(0,0,0,0.15)] dark:shadow-none font-sans"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1 relative" style={{ backgroundColor: "#4d4d4d" }}>
                <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-black dark:text-white/40" />
                <input 
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search countries..."
                  className="w-full bg-zinc-50/10 dark:bg-[#757575]/30 border-2 border-black dark:border-white/10 pl-9 pr-16 py-2 text-[10px] uppercase font-bold outline-none text-black dark:text-white placeholder:text-black/40 font-sans shadow-inner"
                  style={{ backgroundColor: "#757575" }}
                />
                <button
                  onClick={() => {
                    detectCountry();
                    setShowOptions(false);
                  }}
                  disabled={isDetecting}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] font-black uppercase tracking-widest text-black/40 hover:text-black dark:text-white/40 dark:hover:text-white transition-colors"
                >
                  {isDetecting ? "..." : "Locate"}
                </button>
              </div>
              <button 
                onClick={() => setShowOptions(false)}
                className="text-black/60 dark:text-white/40 hover:text-red-500"
              >
                <X size={14} color="#020202" style={{ backgroundColor: "#5d5d5d" }} />
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto no-scrollbar p-1" style={{ backgroundColor: "#c7c5c5" }}>
              {filteredCountries.map((c) => (
                <button
                  key={c.name}
                  onClick={() => {
                    setSelectedCountry(c);
                    setSearch("");
                    setShowOptions(false);
                  }}
                  className={cn(
                    "px-3 py-2 border-2 text-[9px] font-bold transition-all text-left flex items-center justify-between font-sans",
                    selectedCountry.name === c.name 
                      ? "bg-black text-white dark:bg-white dark:text-black border-black dark:border-white" 
                      : "border-black/20 hover:bg-black/5 text-black"
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    <img 
                      src={`https://flagcdn.com/w40/${c.code.toLowerCase()}.png`}
                      width="16"
                      alt={`${c.name} flag`}
                      className="rounded-sm shadow-sm"
                    />
                    <span className="truncate font-black" style={{ color: "#000000" }}>{c.name}</span>
                  </div>
                  <span className="text-[7px] opacity-40 shrink-0">{c.continent.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative flex items-center" style={{ backgroundColor: "rgba(77, 77, 77, 0.01)" }}>
        <button
          onClick={() => setShowOptions(!showOptions)}
          className={cn(
            "absolute left-2 p-3 border-2 transition-all z-10",
            showOptions 
              ? "bg-black text-white dark:bg-white dark:text-black border-transparent" 
              : "border-black dark:border-white/10 text-black dark:text-white/60 hover:bg-black/5 dark:hover:text-white"
          )}
          style={{ borderColor: "#4d4d4d", backgroundColor: "rgba(77, 77, 77, 0.01)" }}
          id="toggle-options"
        >
          <MoreHorizontal size={16} color="#4d4d4d" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Whisper to the void..."
          className={cn(
            "w-full bg-white/5 dark:bg-white/10 backdrop-blur-sm border-2 border-black dark:border-white/10 px-16 py-4 outline-none transition-all text-sm md:text-base font-bold font-sans",
            isOverLimit ? "text-red-500 border-red-500" : "text-black dark:text-white focus:ring-2 focus:ring-black/20",
            "placeholder:text-black dark:placeholder:text-white/20"
          )}
          style={{ borderColor: "#070707", backgroundColor: "rgba(77, 77, 77, 0.01)" }}
          maxLength={2000}
          id="echo-input"
        />

        <div className="absolute right-2 flex items-center gap-4 font-sans z-20">
          <span className={cn(
            "text-[8px] font-black tracking-widest uppercase transition-colors",
            isOverLimit ? "text-red-500" : (wordCount > 250 ? "text-orange-500" : "text-zinc-500 grayscale opacity-40")
          )}>
            {wordCount}/300
          </span>
          <div className="flex items-center gap-2 pr-2">
            <div className="w-6 h-4 overflow-hidden rounded-sm border border-black/10 flex items-center justify-center">
              <img 
                src={`https://flagcdn.com/w40/${selectedCountry.code.toLowerCase()}.png`}
                width="24"
                alt={`${selectedCountry.name} flag`}
                className="object-cover"
              />
            </div>
            <button
              onClick={handlePost}
              disabled={!text.trim() || isOverLimit}
              className={cn(
                "px-6 py-2 text-[10px] font-black uppercase tracking-widest transition-all border-2 font-sans",
                text.trim() && !isOverLimit 
                  ? "bg-black text-white dark:bg-white dark:text-black border-transparent hover:scale-105 shadow-[4px_4px_0_rgba(0,0,0,1)] dark:shadow-[4px_4px_0_rgba(255,255,255,0.1)]" 
                  : "bg-transparent border-black dark:border-white/10 text-black dark:text-white/10 cursor-not-allowed"
              )}
              style={{ color: "#535353", borderColor: "#4d4d4d" }}
              id="send-button"
            >
              Post
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
