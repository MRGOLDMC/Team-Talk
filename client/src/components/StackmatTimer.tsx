import { useEffect, useState, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import { WsMessage, WS_EVENTS } from "@shared/schema";

interface StackmatTimerProps {
  onStart: () => void;
  onStop: (time: number) => void;
  isInspecting?: boolean;
  disabled?: boolean;
}

export function StackmatTimer({ onStart, onStop, isInspecting = false, disabled = false }: StackmatTimerProps) {
  const [time, setTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  
  const requestRef = useRef<number>();
  const startTimeRef = useRef<number>(0);
  const holdTimeoutRef = useRef<NodeJS.Timeout>();
  
  // Format time (ms -> MM:SS.ms)
  const formatTime = (ms: number) => {
    if (ms === 0) return "0.00";
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const remS = s % 60;
    const remMs = Math.floor((ms % 1000) / 10); // Show hundredths
    
    if (m > 0) {
      return `${m}:${remS.toString().padStart(2, '0')}.${remMs.toString().padStart(2, '0')}`;
    }
    return `${remS}.${remMs.toString().padStart(2, '0')}`;
  };

  const updateTimer = useCallback(() => {
    if (!startTimeRef.current) return;
    const now = performance.now();
    setTime(now - startTimeRef.current);
    requestRef.current = requestAnimationFrame(updateTimer);
  }, []);

  // Keyboard handlers
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (disabled || isRunning) {
        if (isRunning) {
            // Stop on any key press
            setIsRunning(false);
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
            const finalTime = performance.now() - startTimeRef.current;
            setTime(finalTime);
            onStop(finalTime);
        }
        return;
    }
    
    if (e.code === "Space" && !e.repeat && !isHolding) {
      setIsHolding(true);
      setTime(0); // Reset display
      
      // Hold for 0.5s to be ready
      holdTimeoutRef.current = setTimeout(() => {
        setIsReady(true);
      }, 550); 
    }
  }, [disabled, isRunning, isHolding, onStop]);

  const handleKeyUp = useCallback((e: KeyboardEvent) => {
    if (e.code === "Space") {
      if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
      setIsHolding(false);
      
      if (isReady && !isRunning) {
        // START!
        setIsReady(false);
        setIsRunning(true);
        onStart();
        startTimeRef.current = performance.now();
        requestRef.current = requestAnimationFrame(updateTimer);
      } else {
        // Released too early
        setIsReady(false);
      }
    }
  }, [isReady, isRunning, onStart, updateTimer]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  // Touch handlers for mobile support (tap area)
  const handleTouchStart = () => {
      if (disabled || isRunning) {
          if (isRunning) {
              setIsRunning(false);
              if (requestRef.current) cancelAnimationFrame(requestRef.current);
              const finalTime = performance.now() - startTimeRef.current;
              setTime(finalTime);
              onStop(finalTime);
          }
          return;
      }
      if (!isHolding) {
          setIsHolding(true);
          setTime(0);
          holdTimeoutRef.current = setTimeout(() => {
              setIsReady(true);
          }, 550);
      }
  };

  const handleTouchEnd = () => {
      if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
      setIsHolding(false);
      if (isReady && !isRunning) {
          setIsReady(false);
          setIsRunning(true);
          onStart();
          startTimeRef.current = performance.now();
          requestRef.current = requestAnimationFrame(updateTimer);
      } else {
          setIsReady(false);
      }
  };

  // Visual state classes
  const timerColor = isRunning 
    ? "text-foreground" 
    : isReady 
      ? "text-[var(--status-ready)]" // Green when ready
      : isHolding 
        ? "text-[var(--status-error)]" // Red when holding but not ready
        : "text-foreground";

  return (
    <div 
      className="flex flex-col items-center justify-center w-full py-12 select-none touch-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className={cn(
        "font-mono text-8xl md:text-9xl font-bold transition-colors duration-100 tabular-nums tracking-wider",
        timerColor,
        isReady && "animate-pulse"
      )}>
        {formatTime(time)}
      </div>
      
      <div className="mt-8 text-muted-foreground font-medium text-sm uppercase tracking-widest">
        {isRunning ? "SOLVING" : isReady ? "RELEASE TO START" : isHolding ? "HOLD" : isInspecting ? "INSPECTION" : "SPACEBAR TO START"}
      </div>
    </div>
  );
}
