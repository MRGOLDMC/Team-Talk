import { useEffect, useRef } from "react";
import { type Instance as PeerInstance } from "simple-peer";
import { User, Mic, MicOff, Video, VideoOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface VideoFeedProps {
  stream?: MediaStream;
  peer?: PeerInstance;
  playerName: string;
  isSelf?: boolean;
  status?: string; // idle, inspecting, racing, finished
  className?: string;
  muted?: boolean;
}

export function VideoFeed({ stream, peer, playerName, isSelf, status, className, muted = false }: VideoFeedProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (peer) {
      peer.on("stream", (remoteStream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = remoteStream;
        }
      });
    } else if (stream && videoRef.current) {
      // Local stream
      videoRef.current.srcObject = stream;
    }
  }, [peer, stream]);

  const getStatusColor = (s?: string) => {
    switch(s) {
      case "racing": return "border-primary shadow-[0_0_15px_rgba(124,58,237,0.5)]";
      case "finished": return "border-[var(--status-ready)] shadow-[0_0_15px_rgba(34,197,94,0.5)]";
      case "inspecting": return "border-[var(--status-waiting)]";
      default: return "border-transparent";
    }
  };

  return (
    <div className={cn(
      "relative aspect-video bg-black/40 rounded-xl overflow-hidden border-2 transition-all duration-300",
      getStatusColor(status),
      className
    )}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isSelf || muted} // Always mute self to prevent echo
        className="w-full h-full object-cover mirror-mode"
        style={isSelf ? { transform: 'scaleX(-1)' } : undefined}
      />
      
      {!stream && !peer && (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
          <User className="w-16 h-16" />
        </div>
      )}

      {/* Overlay */}
      <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/80 to-transparent flex items-end justify-between">
        <span className="text-white font-medium text-sm truncate max-w-[70%]">
          {playerName} {isSelf && "(You)"}
        </span>
        
        <div className="flex gap-2">
           {/* Visual indicators for mic/cam could go here based on props */}
        </div>
      </div>
      
      {/* Status Badge */}
      {status && status !== 'idle' && (
         <div className={cn(
           "absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
           status === 'racing' && "bg-primary text-white",
           status === 'finished' && "bg-[var(--status-ready)] text-white",
           status === 'inspecting' && "bg-[var(--status-waiting)] text-black",
         )}>
           {status}
         </div>
      )}
    </div>
  );
}
