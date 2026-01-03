import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { WS_EVENTS, type WsMessage, type RoomState } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";

export function useSocket(roomCode: string, playerName: string) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!roomCode || !playerName) return;

    // Connect to same host
    const socket = io(window.location.origin, {
      path: "/socket.io",
      transports: ["websocket"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Connected to websocket");
      setConnected(true);
      
      // Join room immediately upon connection
      socket.emit(WS_EVENTS.JOIN_ROOM, { code: roomCode, name: playerName });
    });

    socket.on("disconnect", () => {
      console.log("Disconnected from websocket");
      setConnected(false);
    });

    socket.on(WS_EVENTS.ROOM_STATE, (state: RoomState) => {
      setRoomState(state);
      // Also update the react-query cache to keep it in sync
      queryClient.setQueryData([api.rooms.get.path, roomCode], state);
    });

    socket.on(WS_EVENTS.ERROR, (error: { message: string }) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [roomCode, playerName, toast, queryClient]);

  const emit = useCallback(<T>(event: string, payload: T) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit(event, payload);
    }
  }, []);

  return { 
    socket: socketRef.current, 
    connected, 
    roomState, 
    emit 
  };
}
