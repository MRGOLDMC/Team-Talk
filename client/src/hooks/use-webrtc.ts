import { useEffect, useRef, useState } from "react";
import SimplePeer, { type Instance as PeerInstance } from "simple-peer";
import type { Socket } from "socket.io-client";
import { WS_EVENTS } from "@shared/schema";

interface PeerData {
  peerId: string; // socketId of the remote peer
  peer: PeerInstance;
}

export function useWebRTC(socket: Socket | null, stream: MediaStream | null) {
  const peersRef = useRef<PeerData[]>([]);
  const [peers, setPeers] = useState<PeerData[]>([]);

  useEffect(() => {
    if (!socket || !stream) return;

    // Listen for signals from other peers
    socket.on(WS_EVENTS.SIGNAL, ({ senderId, signal }: { senderId: string, signal: any }) => {
      const item = peersRef.current.find((p) => p.peerId === senderId);

      if (item) {
        // If we already have a peer connection, signal it
        item.peer.signal(signal);
      } else {
        // If this is a new incoming connection (we are not initiator)
        const peer = new SimplePeer({
          initiator: false,
          trickle: false,
          stream,
        });

        peer.on("signal", (signalData) => {
          socket.emit(WS_EVENTS.SIGNAL, { targetId: senderId, signal: signalData });
        });

        const newPeer = { peerId: senderId, peer };
        peersRef.current.push(newPeer);
        setPeers((prev) => [...prev, newPeer]);
      }
    });

    // When a user joins, we might receive a "user-joined" or similar if we were implementing strict room logic
    // But for mesh, usually we iterate over existing users. 
    // Simplified: server should probably orchestrate "connect to X".
    // For this implementation, we'll rely on server forwarding 'signal' events primarily.
    // NOTE: A proper mesh requires knowing WHO to connect to. 
    // We'll assume the server sends a 'users-in-room' list on join, OR triggers us to initiate.
    
    // Listen for 'initiate-peer' event from server (custom event for this hook)
    socket.on("initiate-signal", ({ targetId }: { targetId: string }) => {
      const peer = new SimplePeer({
        initiator: true,
        trickle: false,
        stream,
      });

      peer.on("signal", (signalData) => {
        socket.emit(WS_EVENTS.SIGNAL, { targetId, signal: signalData });
      });

      const newPeer = { peerId: targetId, peer };
      peersRef.current.push(newPeer);
      setPeers((prev) => [...prev, newPeer]);
    });
    
    socket.on("user-left", ({ socketId }: { socketId: string }) => {
       const peerObj = peersRef.current.find(p => p.peerId === socketId);
       if (peerObj) {
         peerObj.peer.destroy();
       }
       peersRef.current = peersRef.current.filter(p => p.peerId !== socketId);
       setPeers(prev => prev.filter(p => p.peerId !== socketId));
    });

    return () => {
      socket.off(WS_EVENTS.SIGNAL);
      socket.off("initiate-signal");
      socket.off("user-left");
      peersRef.current.forEach(({ peer }) => peer.destroy());
    };
  }, [socket, stream]);

  return peers;
}
