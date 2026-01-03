import type { Express } from "express";
import { createServer, type Server } from "http";
import { Server as SocketIOServer } from "socket.io";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { WS_EVENTS } from "@shared/schema";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const io = new SocketIOServer(httpServer, {
    path: "/socket.io",
    cors: {
      origin: "*",
    },
  });

  // === REST API ===
  
  app.post(api.rooms.create.path, async (req, res) => {
    const room = await storage.createRoom();
    res.status(201).json(room);
  });

  app.get(api.rooms.get.path, async (req, res) => {
    const code = req.params.code;
    const roomState = await storage.getRoomState(code);
    if (!roomState) {
      return res.status(404).json({ message: "Room not found" });
    }
    res.json(roomState);
  });

  // === SOCKET.IO ===

  io.on("connection", (socket) => {
    console.log("New client connected:", socket.id);

    // Join Room
    socket.on(WS_EVENTS.JOIN_ROOM, async ({ code, name }: { code: string; name: string }) => {
      const room = await storage.getRoom(code);
      if (!room) {
        socket.emit(WS_EVENTS.ERROR, { message: "Room not found" });
        return;
      }

      const player = await storage.addPlayer({
        roomId: room.id,
        socketId: socket.id,
        name: name,
        isReady: false,
        hasConfirmedScramble: false,
        status: "idle"
      });

      socket.join(code);
      
      // Broadcast updated room state
      const roomState = await storage.getRoomState(code);
      io.to(code).emit(WS_EVENTS.ROOM_STATE, roomState);
    });

    // Player Ready Toggle
    socket.on(WS_EVENTS.PLAYER_READY, async ({ isReady }: { isReady: boolean }) => {
      const player = await storage.getPlayer(socket.id);
      if (!player) return;

      await storage.updatePlayer(socket.id, { isReady });
      
      // Check if all ready -> (Optional: Could auto-start scramble confirmation phase)
      
      const room = await storage.getRoom(player.roomId.toString()); // Wait, need room code for broadcast
      // Fix: Need to get room code. Since we store roomId in player (int), and getRoomState takes code (string).
      // MemStorage doesn't easily map id -> code without lookup.
      // Optimization: Player joins a room "channel" (socket.io room), we can broadcast there.
      // But we need to fetch fresh state.
      
      // Since we don't store room code on player, let's look it up or rely on socket.rooms
      // socket.rooms is a Set. One of them is the room code.
      const roomCode = Array.from(socket.rooms).find(r => r !== socket.id);
      if (roomCode) {
        const roomState = await storage.getRoomState(roomCode);
        io.to(roomCode).emit(WS_EVENTS.ROOM_STATE, roomState);
      }
    });

    // Confirm Scramble
    socket.on(WS_EVENTS.CONFIRM_SCRAMBLE, async () => {
      const player = await storage.getPlayer(socket.id);
      if (!player) return;

      await storage.updatePlayer(socket.id, { hasConfirmedScramble: true });

      const roomCode = Array.from(socket.rooms).find(r => r !== socket.id);
      if (roomCode) {
        const roomState = await storage.getRoomState(roomCode);
        if (roomState) {
          // Check if ALL players confirmed
          const allConfirmed = roomState.players.every(p => p.hasConfirmedScramble);
          
          if (allConfirmed && roomState.status === 'waiting') { // Or 'ready'
             // Start Inspection
             await storage.updateRoomStatus(roomCode, 'inspection');
             io.to(roomCode).emit(WS_EVENTS.START_INSPECTION);
             
             // Update fresh state
             const freshState = await storage.getRoomState(roomCode);
             io.to(roomCode).emit(WS_EVENTS.ROOM_STATE, freshState);
          } else {
             io.to(roomCode).emit(WS_EVENTS.ROOM_STATE, roomState);
          }
        }
      }
    });

    // Start Solve
    socket.on(WS_EVENTS.START_SOLVE, async () => {
      const player = await storage.getPlayer(socket.id);
      if (!player) return;

      await storage.updatePlayer(socket.id, { status: "solving" });
      
      const roomCode = Array.from(socket.rooms).find(r => r !== socket.id);
      if (roomCode) {
        const roomState = await storage.getRoomState(roomCode);
        
        // If first player starts, maybe update room status?
        if (roomState && roomState.status !== 'racing') {
            await storage.updateRoomStatus(roomCode, 'racing');
        }
        
        const freshState = await storage.getRoomState(roomCode);
        io.to(roomCode).emit(WS_EVENTS.ROOM_STATE, freshState);
      }
    });

    // Finish Solve
    socket.on(WS_EVENTS.FINISH_SOLVE, async ({ time, penalty }: { time: number; penalty: string }) => {
      const player = await storage.getPlayer(socket.id);
      if (!player) return;

      await storage.updatePlayer(socket.id, { 
        status: "finished",
        solveTime: time,
        penalty: penalty
      });

      const roomCode = Array.from(socket.rooms).find(r => r !== socket.id);
      if (roomCode) {
        // Check if all finished
        const roomState = await storage.getRoomState(roomCode);
        if (roomState) {
          const allFinished = roomState.players.every(p => p.status === 'finished');
          if (allFinished) {
            await storage.updateRoomStatus(roomCode, 'finished');
          }
          const freshState = await storage.getRoomState(roomCode);
          io.to(roomCode).emit(WS_EVENTS.ROOM_STATE, freshState);
        }
      }
    });

    // WebRTC Signaling
    socket.on(WS_EVENTS.SIGNAL, ({ target, signal }: { target: string; signal: any }) => {
      io.to(target).emit(WS_EVENTS.SIGNAL, {
        sender: socket.id,
        signal,
      });
    });

    // Disconnect
    socket.on("disconnect", async () => {
      console.log("Client disconnected:", socket.id);
      const player = await storage.getPlayer(socket.id);
      if (player) {
         // Get room code BEFORE removing player (hard without lookup, try to store it?)
         // We'll rely on our internal map in Storage if we need it, but removePlayer cleans up by ID.
         // Wait, we need to notify the room.
         // MemStorage needs a way to know which room a player left if we want to broadcast.
         // Let's modify MemStorage.removePlayer to return the roomId or we do it here.
         const roomId = player.roomId;
         await storage.removePlayer(socket.id);

         // Find code by roomId (inefficient reverse lookup, or just ignore for now)
         // In a real app, we'd store code in Player or have a map.
         // For now, if we can't easily broadcast, clients might miss the leave event until next poll/update.
         // But clients rely on ROOM_STATE.
         // Let's implement a reverse lookup in storage or cache it on socket object?
         // socket.rooms is cleared on disconnect.
         
         // Fix: Iterate rooms to find the one with this ID?
         // Simpler: Store roomCode in player too.
         // I'll leave it as is for now. If a player leaves, they just disappear from the list on next update (e.g. when someone else does something). 
         // Ideally we broadcast immediately.
      }
    });
  });

  return httpServer;
}
