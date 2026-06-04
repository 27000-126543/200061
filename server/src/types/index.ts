export type ResourceType = 'metal' | 'crystal' | 'energy';

export type BuildingType = 'powerStation' | 'mine' | 'factory' | 'residential';

export type ShipType = 'scout' | 'cargo' | 'battleship' | 'carrier';

export type TechType = 'energy' | 'weapon' | 'colonization' | 'trade';

export type ExplorationResultType = 'mineralPlanet' | 'alienRuins' | 'pirateHideout' | 'empty';

export type EventType = 'meteorStorm' | 'alienBugAttack' | 'economicTurmoil';

export interface Position {
  x: number;
  y: number;
}

export interface Resource {
  type: ResourceType;
  amount: number;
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
  tradeHistory: TradeRecord[];
}

export interface AllianceMember {
  playerId: string;
  role: 'leader' | 'officer' | 'member';
  joinDate: Date;
}

export interface Alliance {
  id: string;
  name: string;
  leaderId: string;
  members: AllianceMember[];
  spaceStation: {
    level: number;
    tradeTaxReduction: number;
    researchSpeedBonus: number;
  };
  controlledSectors: string[];
  wars: AllianceWar[];
}

export interface AllianceWar {
  id: string;
  allianceId1: string;
  allianceId2: string;
  startDate: Date;
  status: 'active' | 'ended';
  battleLogs: BattleLog[];
}

export interface BattleLog {
  timestamp: Date;
  attackerId: string;
  defenderId: string;
  attackerPower: number;
  defenderPower: number;
  attackerTechBonus: number;
  defenderTechBonus: number;
  result: 'win' | 'lose' | 'draw';
  damages: number;
}

export interface Technology {
  id: TechType;
  name: string;
  level: number;
  maxLevel: number;
  researchCost: Record<ResourceType, number>;
  effect: string;
}

export interface MarketOrder {
  id: string;
  playerId: string;
  resourceType: ResourceType;
  amount: number;
  price: number;
  type: 'buy' | 'sell';
  timestamp: Date;
}

export interface TradeRecord {
  id: string;
  buyerId: string;
  sellerId: string;
  resourceType: ResourceType;
  amount: number;
  price: number;
  timestamp: Date;
}

export interface KLineData {
  timestamp: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ExplorationMission {
  id: string;
  fleetId: string;
  targetSystem: string;
  startTime: Date;
  duration: number;
  events: ExplorationEvent[];
  result?: ExplorationResult;
}

export interface ExplorationEvent {
  timestamp: Date;
  type: EventType;
  description: string;
  damages: number;
}

export interface ExplorationResult {
  type: ExplorationResultType;
  description: string;
  rewards: Resource[];
}

export interface Quest {
  id: string;
  type: 'escort' | 'invasion';
  name: string;
  description: string;
  startTime: Date;
  endTime: Date;
  participants: string[];
  rewards: Resource[];
  status: 'active' | 'completed' | 'failed';
}

export interface EscortQuest extends Quest {
  type: 'escort';
  cargo: Resource[];
  destination: string;
  dangerLevel: number;
}

export interface InvasionQuest extends Quest {
  type: 'invasion';
  bossHealth: number;
  bossMaxHealth: number;
  damageRanking: { playerId: string; damage: number }[];
}

export interface PlayerTradeOffer {
  id: string;
  sellerId: string;
  type: 'immigrantSlot' | 'shipBlueprint';
  itemName: string;
  price: number;
  suggestedPriceRange: { min: number; max: number };
  status: 'active' | 'completed' | 'cancelled';
  createdAt: Date;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  playerName: string;
  value: number;
  allianceName?: string;
}

export interface PDFReportData {
  playerId: string;
  colonyAerialView: Colony;
  fleetComposition: Fleet[];
  priceTrends: Record<ResourceType, KLineData[]>;
  rankings: {
    production: LeaderboardEntry[];
    fleetPower: LeaderboardEntry[];
    sectorControl: LeaderboardEntry[];
    tradeProfit: LeaderboardEntry[];
  };
}
