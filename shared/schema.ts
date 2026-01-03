import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===
export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(), // Room ID/Slug
  status: text("status").notNull().default("waiting"), // waiting, scrambling, inspection, racing, finished
  scramble: text("scramble").notNull(), // The shared scramble string
  createdAt: timestamp("created_at").defaultNow(),
});

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  roomId: integer("room_id").notNull(), // FK reference (logical)
  socketId: text("socket_id").notNull(), // For mapping WS to player
  name: text("name").notNull(),
  isReady: boolean("is_ready").default(false),
  hasConfirmedScramble: boolean("has_confirmed_scramble").default(false),
  
  // Race Results
  solveTime: integer("solve_time"), // in milliseconds
  penalty: text("penalty"), // "none", "+2", "DNF"
  
  // Status
  status: text("status").default("idle"), // idle, inspecting, racing, finished
  
  joinedAt: timestamp("joined_at").defaultNow(),
});

// === SCHEMAS ===
export const insertRoomSchema = createInsertSchema(rooms).omit({ id: true, createdAt: true });
export const insertPlayerSchema = createInsertSchema(players).omit({ id: true, joinedAt: true });

// === EXPLICIT TYPES ===
export type Room = typeof rooms.$inferSelect;
export type Player = typeof players.$inferSelect;
export type InsertRoom = z.infer<typeof insertRoomSchema>;
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;

// === API TYPES ===
export type CreateRoomRequest = { name?: string }; // Optional room name? Or just auto-generate
export type JoinRoomRequest = { code: string; name: string };

export type RoomState = Room & {
  players: Player[];
};

// === WEBSOCKET EVENTS ===
export const WS_EVENTS = {
  // Client -> Server
  JOIN_ROOM: 'join_room',
  LEAVE_ROOM: 'leave_room',
  PLAYER_READY: 'player_ready',
  CONFIRM_SCRAMBLE: 'confirm_scramble',
  START_INSPECTION: 'start_inspection',
  START_SOLVE: 'start_solve',
  FINISH_SOLVE: 'finish_solve', // Payload: { time: number, penalty: string }
  UPDATE_STATUS: 'update_status', // Camera/Mic toggle
  SIGNAL: 'signal', // WebRTC signaling
  
  // Server -> Client
  ROOM_STATE: 'room_state',
  ERROR: 'error',
  SIGNAL: 'signal', // Forwarding signal
} as const;

export interface WsMessage<T = unknown> {
  type: keyof typeof WS_EVENTS;
  payload: T;
}
