import { useEffect, useState, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useRoom } from "@/hooks/use-rooms";
import { useSocket } from "@/hooks/use-socket";
import { StackmatTimer } from "@/components/StackmatTimer";
import { VideoFeed } from "@/components/VideoFeed";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Copy, Mic, MicOff, Video, VideoOff, Flag, CheckCircle2, RotateCcw, Crown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { WS_EVENTS } from "@shared/schema";
import confetti from "canvas-confetti";
import { useWebRTC } from "@/hooks/use-webrtc";

export default function Room() {
  const { code } = useParams();
  const [name, setName] = useState(localStorage.getItem("cuberace_name") || "");
  const [isNameDialogOpen, setIsNameDialogOpen] = useState(!name);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(true); // Default muted to avoid echo
  const [isVideoOff, setIsVideoOff] = useState(false);
  
  const { data: initialRoom, isLoading, error } = useRoom(code!);
  const { socket, connected, roomState, emit } = useSocket(code!, name);
  const peers = useWebRTC(socket, stream);
  
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Redirect if invalid room
  useEffect(() => {
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setLocation("/");
    }
  }, [error, toast, setLocation]);

  // Request media permissions
  useEffect(() => {
    async function getMedia() {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setStream(s);
        // Start muted locally
        s.getAudioTracks().forEach(track => track.enabled = !isMuted);
      } catch (err) {
        console.error("Failed to get media", err);
        toast({ title: "Media Error", description: "Could not access camera/microphone", variant: "destructive" });
      }
    }
    if (name && !stream) getMedia();
  }, [name, stream, isMuted, toast]);

  // Handle name submission
  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      localStorage.setItem("cuberace_name", name);
      setIsNameDialogOpen(false);
      // Socket connects automatically when name is present via hook dependency
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(window.location.href);
    toast({ title: "Copied!", description: "Room link copied to clipboard." });
  };

  const toggleMic = () => {
    if (stream) {
      const enabled = !stream.getAudioTracks()[0].enabled;
      stream.getAudioTracks().forEach(track => track.enabled = enabled);
      setIsMuted(!enabled);
    }
  };

  const toggleVideo = () => {
    if (stream) {
      const enabled = !stream.getVideoTracks()[0].enabled;
      stream.getVideoTracks().forEach(track => track.enabled = enabled);
      setIsVideoOff(!enabled);
    }
  };

  // Game Actions
  const handleReady = () => emit(WS_EVENTS.PLAYER_READY, {});
  const handleConfirmScramble = () => emit(WS_EVENTS.CONFIRM_SCRAMBLE, {});
  const handleStartSolve = () => emit(WS_EVENTS.START_SOLVE, {});
  
  const handleFinishSolve = (time: number) => {
    emit(WS_EVENTS.FINISH_SOLVE, { time, penalty: "none" });
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });
  };

  // Computed state
  const currentRoom = roomState || initialRoom;
  const selfPlayer = currentRoom?.players.find(p => p.socketId === socket?.id);
  const isSpectating = !selfPlayer;
  
  if (isLoading || isNameDialogOpen) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Dialog open={isNameDialogOpen} onOpenChange={setIsNameDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Enter your name to join</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleJoinRoom} className="space-y-4">
              <Input 
                placeholder="Your Name" 
                value={name} 
                onChange={e => setName(e.target.value)}
                autoFocus
              />
              <Button type="submit" className="w-full">Join Room</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (!currentRoom) return null;

  return (
    <div className="min-h-screen bg-background flex flex-col overflow-hidden">
      {/* Header */}
      <header className="h-16 border-b bg-card/50 backdrop-blur px-6 flex items-center justify-between z-10">
        <div className="flex items-center gap-4">
          <h1 className="font-display font-bold text-xl tracking-wider">CUBERACE</h1>
          <div className="h-4 w-[1px] bg-border" />
          <Button variant="ghost" size="sm" className="font-mono text-muted-foreground hover:text-foreground" onClick={copyCode}>
            {code} <Copy className="ml-2 w-3 h-3" />
          </Button>
        </div>
        
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={toggleMic} className={isMuted ? "text-destructive" : ""}>
            {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleVideo} className={isVideoOff ? "text-destructive" : ""}>
            {isVideoOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
          </Button>
          <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary ml-2">
            {name.substring(0, 2).toUpperCase()}
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Main Game Area */}
        <div className="flex-1 flex flex-col relative">
          
          {/* Video Grid */}
          <div className="flex-1 p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 overflow-y-auto content-start">
            {/* Self Video */}
            <VideoFeed 
              stream={stream || undefined} 
              playerName={name} 
              isSelf 
              status={selfPlayer?.status}
              muted={true} // Always mute self
            />
            
            {/* Remote Peers */}
            {peers.map(({ peerId, peer }) => {
              const player = currentRoom.players.find(p => p.socketId === peerId);
              return (
                <VideoFeed 
                  key={peerId} 
                  peer={peer} 
                  playerName={player?.name || "Unknown"}
                  status={player?.status}
                />
              );
            })}
          </div>

          {/* Bottom Control Area */}
          <div className="h-1/3 min-h-[300px] bg-card/30 backdrop-blur-md border-t flex flex-col items-center justify-center p-6 relative">
             {/* Scramble Display */}
             <div className="absolute top-0 -translate-y-1/2 bg-card border px-6 py-2 rounded-full shadow-xl">
               <span className="font-mono font-medium text-lg md:text-xl text-primary tracking-wide">
                 {currentRoom.scramble}
               </span>
             </div>

             {/* Game State Logic */}
             {currentRoom.status === 'waiting' && (
               <div className="text-center space-y-4">
                 <p className="text-muted-foreground">Waiting for players to ready up...</p>
                 <Button 
                   size="xl" 
                   onClick={handleReady}
                   variant={selfPlayer?.isReady ? "secondary" : "default"}
                   className={selfPlayer?.isReady ? "opacity-50" : "animate-pulse"}
                 >
                   {selfPlayer?.isReady ? "Ready!" : "I'm Ready"}
                 </Button>
               </div>
             )}

             {currentRoom.status === 'scrambling' && (
                <div className="text-center space-y-4 animate-in zoom-in-95 duration-300">
                  <h3 className="text-xl font-display text-white">Scramble Phase</h3>
                  <p className="text-muted-foreground text-sm max-w-md mx-auto">
                    Scramble your cube using the sequence above. Press confirm when done.
                  </p>
                  <Button 
                    size="lg" 
                    onClick={handleConfirmScramble}
                    disabled={selfPlayer?.hasConfirmedScramble}
                    className="w-48"
                  >
                    {selfPlayer?.hasConfirmedScramble ? <CheckCircle2 className="mr-2 w-5 h-5"/> : "Confirm Scramble"}
                    {selfPlayer?.hasConfirmedScramble ? "Waiting..." : "Confirm"}
                  </Button>
                </div>
             )}

             {(currentRoom.status === 'inspection' || currentRoom.status === 'racing') && (
               <StackmatTimer 
                 onStart={handleStartSolve}
                 onStop={handleFinishSolve}
                 isInspecting={currentRoom.status === 'inspection'}
                 disabled={selfPlayer?.status === 'finished'}
               />
             )}
             
             {currentRoom.status === 'finished' && (
                <div className="text-center space-y-4">
                  <h2 className="text-3xl font-display font-bold text-[var(--status-ready)]">Race Finished!</h2>
                  <Button onClick={handleReady} variant="outline">Play Again <RotateCcw className="ml-2 w-4 h-4"/></Button>
                </div>
             )}
          </div>
        </div>

        {/* Right Sidebar - Leaderboard */}
        <aside className="w-80 bg-card border-l flex flex-col">
          <div className="p-4 border-b font-display font-bold text-sm tracking-widest text-muted-foreground">
            PLAYERS ({currentRoom.players.length})
          </div>
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-3">
              {currentRoom.players
                .sort((a, b) => (a.solveTime || Infinity) - (b.solveTime || Infinity))
                .map((player, idx) => (
                <div 
                  key={player.socketId} 
                  className={cn(
                    "flex items-center justify-between p-3 rounded-lg border bg-secondary/30",
                    player.status === 'finished' && idx === 0 && "border-[var(--status-ready)]/50 bg-[var(--status-ready)]/10"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative">
                       <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold">
                         {player.name.substring(0, 2).toUpperCase()}
                       </div>
                       {player.isReady && currentRoom.status === 'waiting' && (
                         <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-[var(--status-ready)] rounded-full border-2 border-background" />
                       )}
                    </div>
                    <div>
                      <div className="font-medium text-sm flex items-center gap-2">
                        {player.name}
                        {player.status === 'finished' && idx === 0 && <Crown className="w-3 h-3 text-[var(--status-ready)]" />}
                      </div>
                      <div className="text-xs text-muted-foreground capitalize">{player.status}</div>
                    </div>
                  </div>
                  
                  <div className="font-mono font-bold">
                    {player.solveTime ? (player.solveTime / 1000).toFixed(2) : "--"}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </aside>
      </main>
    </div>
  );
}
