import { Room, Player, InsertRoom, InsertPlayer, RoomState } from "@shared/schema";
import { randomBytes } from "crypto";

export interface IStorage {
  // Rooms
  createRoom(name?: string): Promise<Room>;
  getRoom(code: string): Promise<Room | undefined>;
  updateRoomStatus(code: string, status: string): Promise<void>;
  updateRoomScramble(code: string, scramble: string): Promise<void>;

  // Players
  addPlayer(player: InsertPlayer): Promise<Player>;
  removePlayer(socketId: string): Promise<void>;
  getPlayer(socketId: string): Promise<Player | undefined>;
  getPlayersInRoom(roomId: number): Promise<Player[]>;
  updatePlayer(socketId: string, updates: Partial<Player>): Promise<Player | undefined>;
  
  // Helpers
  getRoomState(code: string): Promise<RoomState | undefined>;
}

export class MemStorage implements IStorage {
  private rooms: Map<string, Room>; // code -> Room
  private players: Map<string, Player>; // socketId -> Player
  private roomPlayers: Map<number, Set<string>>; // roomId -> Set<socketId>
  
  private nextRoomId = 1;
  private nextPlayerId = 1;

  constructor() {
    this.rooms = new Map();
    this.players = new Map();
    this.roomPlayers = new Map();
  }

  async createRoom(name?: string): Promise<Room> {
    const id = this.nextRoomId++;
    const code = randomBytes(3).toString('hex').toUpperCase(); // 6 chars
    
    // Generate initial scramble
    const scramble = "R U R' U'"; // Placeholder, will be replaced by client/server logic
    
    const room: Room = {
      id,
      code,
      status: "waiting",
      scramble,
      createdAt: new Date(),
    };
    
    this.rooms.set(code, room);
    this.roomPlayers.set(id, new Set());
    
    return room;
  }

  async getRoom(code: string): Promise<Room | undefined> {
    return this.rooms.get(code);
  }

  async updateRoomStatus(code: string, status: string): Promise<void> {
    const room = this.rooms.get(code);
    if (room) {
      room.status = status;
      this.rooms.set(code, room);
    }
  }

  async updateRoomScramble(code: string, scramble: string): Promise<void> {
    const room = this.rooms.get(code);
    if (room) {
      room.scramble = scramble;
      this.rooms.set(code, room);
    }
  }

  async addPlayer(insertPlayer: InsertPlayer): Promise<Player> {
    const id = this.nextPlayerId++;
    const player: Player = {
      ...insertPlayer,
      id,
      isReady: false,
      hasConfirmedScramble: false,
      solveTime: null,
      penalty: null,
      status: "idle",
      joinedAt: new Date(),
    };
    
    this.players.set(player.socketId, player);
    
    const playersInRoom = this.roomPlayers.get(player.roomId) || new Set();
    playersInRoom.add(player.socketId);
    this.roomPlayers.set(player.roomId, playersInRoom);
    
    return player;
  }

  async removePlayer(socketId: string): Promise<void> {
    const player = this.players.get(socketId);
    if (player) {
      const playersInRoom = this.roomPlayers.get(player.roomId);
      if (playersInRoom) {
        playersInRoom.delete(socketId);
      }
      this.players.delete(socketId);
    }
  }

  async getPlayer(socketId: string): Promise<Player | undefined> {
    return this.players.get(socketId);
  }

  async getPlayersInRoom(roomId: number): Promise<Player[]> {
    const socketIds = this.roomPlayers.get(roomId);
    if (!socketIds) return [];
    
    return Array.from(socketIds)
      .map(id => this.players.get(id)!)
      .filter(Boolean);
  }

  async updatePlayer(socketId: string, updates: Partial<Player>): Promise<Player | undefined> {
    const player = this.players.get(socketId);
    if (!player) return undefined;
    
    const updatedPlayer = { ...player, ...updates };
    this.players.set(socketId, updatedPlayer);
    return updatedPlayer;
  }

  async getRoomState(code: string): Promise<RoomState | undefined> {
    const room = await this.getRoom(code);
    if (!room) return undefined;
    
    const players = await this.getPlayersInRoom(room.id);
    return { ...room, players };
  }
}

export const storage = new MemStorage();
