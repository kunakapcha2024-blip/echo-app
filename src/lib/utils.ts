import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BAD_WORDS = [
  "fuck", "shit", "ass", "bitch", "crap", "damn", "dick", "pussy", "faggot", "nigger", "cunt", "bastard", "slut", "whore", "prick", "wanker", "piss", "cock", "tit", "jerk", "bollocks", "motherfucker", "fucker", "fucking", "shitting", "douche", "douchebag", "twat", "tosser", "wank", "arse", "arsehole", "dumbass", "jackass", "pissed", "bloody", "clunge", "minge", "knob", "bellend", "nonce", "pedophile", "pedo", "retard", "spastic", "cripple",
  "nigga", "kike", "chink", "spic", "fag", "dyke", "tranny", "shemale", "coon", "nazi", "hitler", "stfu", "gtfo", "lmao", "kys", "kms", "kill yourself", "die in a hole", "garbage human", "trash player", "dog water", "ratio", "canceled", "simp", "incel", "cuck", "libtard", "touch grass", "fatherless", "clout chaser", "pick me", "npc behavior", "delusional", "hard stuck", "carried"
];

const SYMBOLS = ["#", "*", "$", "!", "@", "%", "&", "?", "^", "+", "="];

export function filterProfanity(text: string): { filtered: string, isCensored: boolean } {
  let isCensored = false;
  let filtered = text;
  
  const sortedBadWords = [...BAD_WORDS].sort((a, b) => b.length - a.length);
  
  sortedBadWords.forEach(word => {
    const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escapedWord}\\b`, "gi");
    
    if (regex.test(filtered)) {
      isCensored = true;
      filtered = filtered.replace(regex, (match) => {
        return Array.from({ length: match.length }, () => 
          SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]
        ).join('');
      });
    }
  });
  
  return { filtered, isCensored };
}
