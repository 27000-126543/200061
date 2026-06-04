export type ResourceType = 'metal' | 'crystal' | 'energy';
export type BuildingType = 'powerStation' | 'mine' | 'factory' | 'residential';
export type ShipType = 'scout' | 'cargo' | 'battleship' | 'carrier';
export type TechType = 'energy' | 'weapon' | 'colonization' | 'trade';

export interface Position {
  x: number;
  y: number;
}

export interface ResourceNode {
  id: string;
  type: ResourceType;
  position: Position;
  richness: number;
}

export interface Building {
  id: string;
  type: BuildingType;
  level: number;
  position: Position;
  efficiency: number;
}

export interface Colony {
  id: string;
  name: string;
  playerId: string;
  position: Position;
  buildings: Building[];
  resourceNodes: ResourceNode[];
  population: number;
  maxPopulation: number;
  overallEfficiency: number;
}

export interface Ship {
  id: string;
  type: ShipType;
  name: string;
  fuel: number;
  maxFuel: number;
  oxygen: number;
  maxOxygen: number;
  power: number;
  maxPower: number;
  health: number;
  maxHealth: number;
  status: 'idle' | 'exploring' | 'fighting' | 'trading' | 'returning';
}

export interface Fleet {
  id: string;
  name: string;
  ships: Ship[];
  totalPower: number;
  destination?: string;
  progress: number;
}

export interface Player {
  id: string;
  userId: string;
  name: string;
  colonies: Colony[];
  fleets: Fleet[];
  resources: Record<ResourceType, number>;
  technologies: Record<TechType, number>;
  allianceId?: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface Announcement {
  id: string;
  type: 'info' | 'warning' | 'event' | 'market';
  message: string;
  timestamp: string;
}

export interface MarketOrder {
  id: string;
  playerId: string;
  resourceType: ResourceType;
  amount: number;
  price: number;
  type: 'buy' | 'sell';
  timestamp: string;
}

export interface KLineData {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Alliance {
  id: string;
  name: string;
  leaderId: string;
  members: Array<{
    playerId: string;
    role: 'leader' | 'officer' | 'member';
    joinDate: string;
  }>;
  spaceStation: {
    level: number;
    tradeTaxReduction: number;
    researchSpeedBonus: number;
  };
  controlledSectors: string[];
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  playerName: string;
  value: number;
  allianceName?: string;
}

export interface EscortQuest {
  id: string;
  name: string;
  description: string;
  destination: string;
  dangerLevel: number;
  status: 'active' | 'completed';
  participants: string[];
}

export interface InvasionQuest {
  id: string;
  name: string;
  description: string;
  bossHealth: number;
  bossMaxHealth: number;
  status: 'active' | 'completed';
  participants: string[];
  damageRanking: Array<{ playerId: string; damage: number; rank: number }>;
}

export interface PlayerTradeOffer {
  id: string;
  sellerId: string;
  type: 'immigrantSlot' | 'shipBlueprint';
  itemName: string;
  price: number;
  status: 'active' | 'completed';
}
