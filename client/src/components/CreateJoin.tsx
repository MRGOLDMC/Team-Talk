import { useState } from "react";
import { useCreateRoom } from "@/hooks/use-rooms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { Card } from "@/components/ui/card";
import { Play, Users, ArrowRight, Loader2 } from "lucide-react";

export function CreateJoin() {
  const [code, setCode] = useState("");
  const [, setLocation] = useLocation();
  const createRoom = useCreateRoom();

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim()) {
      setLocation(`/room/${code.trim()}`);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto grid gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
      
      {/* Create Section */}
      <Card className="p-1 bg-gradient-to-br from-primary via-purple-500 to-blue-600 border-none shadow-2xl">
        <div className="bg-card rounded-[calc(var(--radius)-4px)] p-6 h-full flex flex-col items-center text-center space-y-4">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-2">
             <Play className="w-6 h-6 text-primary fill-current" />
          </div>
          <h2 className="text-2xl font-bold font-display">Start a New Race</h2>
          <p className="text-muted-foreground text-sm">Create a private room and invite your friends for a head-to-head speedsolving battle.</p>
          
          <Button 
            onClick={() => createRoom.mutate()} 
            disabled={createRoom.isPending}
            className="w-full mt-2 font-semibold h-12 text-base"
            variant="default"
          >
            {createRoom.isPending ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...</>
            ) : (
              "Create Instant Room"
            )}
          </Button>
        </div>
      </Card>

      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">Or join existing</span>
        </div>
      </div>

      {/* Join Section */}
      <form onSubmit={handleJoin} className="flex gap-2">
        <div className="relative flex-1">
          <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Enter Room Code" 
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="pl-9 h-12 bg-card/50 border-input/50 focus:bg-card transition-all"
          />
        </div>
        <Button type="submit" size="icon" className="h-12 w-12 shrink-0">
          <ArrowRight className="w-5 h-5" />
        </Button>
      </form>
    </div>
  );
}
