import { CreateJoin } from "@/components/CreateJoin";

export default function Home() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl opacity-30 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl opacity-30 translate-y-1/2 pointer-events-none" />

      <div className="z-10 w-full max-w-4xl flex flex-col items-center space-y-12">
        {/* Branding */}
        <div className="text-center space-y-4">
          <div className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold tracking-widest uppercase mb-4 border border-primary/20">
            Multiplayer Speedcubing
          </div>
          <h1 className="text-6xl md:text-8xl font-black font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-gray-200 to-gray-500 text-glow">
            CUBE<span className="text-primary">RACE</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto font-light leading-relaxed">
            Race your friends in real-time. Shared scrambles, synchronized inspection, and instant replays.
          </p>
        </div>

        {/* Main Action Component */}
        <CreateJoin />
      </div>

      <footer className="absolute bottom-6 text-center text-xs text-muted-foreground/40 font-mono">
        PRESS SPACE TO START • READY WHEN YOU ARE
      </footer>
    </div>
  );
}
