import { BuildingType, ShipType, TechType, ResourceType } from '../types';

export const BUILDING_CONFIG: Record<BuildingType, {
  name: string;
  baseProduction: Record<ResourceType, number>;
  baseCost: Record<ResourceType, number>;
  size: { width: number; height: number };
  description: string;
}> = {
  powerStation: {
    name: '能源站',
    baseProduction: { energy: 10, metal: 0, crystal: 0 },
    baseCost: { energy: 50, metal: 100, crystal: 20 },
    size: { width: 2, height: 2 },
    description: '生产能源供殖民地使用'
  },
  mine: {
    name: '矿场',
    baseProduction: { metal: 8, energy: -2, crystal: 0 },
    baseCost: { energy: 30, metal: 50, crystal: 10 },
    size: { width: 3, height: 2 },
    description: '开采金属矿石'
  },
  factory: {
    name: '工厂',
    baseProduction: { crystal: 5, energy: -3, metal: -1 },
    baseCost: { energy: 80, metal: 150, crystal: 50 },
    size: { width: 3, height: 3 },
    description: '加工金属生产晶体'
  },
  residential: {
    name: '居住区',
    baseProduction: { energy: -1, metal: 0, crystal: 0 },
    baseCost: { energy: 40, metal: 80, crystal: 30 },
    size: { width: 2, height: 2 },
    description: '容纳殖民者，增加人口上限'
  }
};

export const SHIP_CONFIG: Record<ShipType, {
  name: string;
  baseFuel: number;
  baseOxygen: number;
  basePower: number;
  baseHealth: number;
  baseCost: Record<ResourceType, number>;
  speed: number;
  capacity: number;
}> = {
  scout: {
    name: '侦察舰',
    baseFuel: 500,
    baseOxygen: 300,
    basePower: 50,
    baseHealth: 100,
    baseCost: { energy: 200, metal: 300, crystal: 50 },
    speed: 10,
    capacity: 10
  },
  cargo: {
    name: '运输舰',
    baseFuel: 800,
    baseOxygen: 500,
    basePower: 30,
    baseHealth: 150,
    baseCost: { energy: 300, metal: 500, crystal: 100 },
    speed: 5,
    capacity: 100
  },
  battleship: {
    name: '战列舰',
    baseFuel: 1000,
    baseOxygen: 600,
    basePower: 200,
    baseHealth: 500,
    baseCost: { energy: 600, metal: 1000, crystal: 300 },
    speed: 6,
    capacity: 20
  },
  carrier: {
    name: '航母',
    baseFuel: 1500,
    baseOxygen: 1000,
    basePower: 150,
    baseHealth: 800,
    baseCost: { energy: 1000, metal: 1500, crystal: 500 },
    speed: 4,
    capacity: 50
  }
};

export const TECH_CONFIG: Record<TechType, {
  name: string;
  description: string;
  baseCost: Record<ResourceType, number>;
  costMultiplier: number;
  effectPerLevel: string;
}> = {
  energy: {
    name: '能源科技',
    description: '提升能源生产效率',
    baseCost: { energy: 100, metal: 50, crystal: 30 },
    costMultiplier: 1.5,
    effectPerLevel: '能源产出+10%'
  },
  weapon: {
    name: '武器科技',
    description: '提升舰队战斗力',
    baseCost: { energy: 150, metal: 100, crystal: 50 },
    costMultiplier: 1.6,
    effectPerLevel: '舰队战力+15%'
  },
  colonization: {
    name: '殖民科技',
    description: '提升殖民地效率',
    baseCost: { energy: 120, metal: 80, crystal: 40 },
    costMultiplier: 1.55,
    effectPerLevel: '生产效率+8%'
  },
  trade: {
    name: '贸易科技',
    description: '降低贸易成本',
    baseCost: { energy: 100, metal: 60, crystal: 60 },
    costMultiplier: 1.45,
    effectPerLevel: '贸易税-5%'
  }
};

export const BASE_RESOURCE_PRICES: Record<ResourceType, number> = {
  energy: 1,
  metal: 2.5,
  crystal: 5
};

export const MARKET_CONFIG = {
  priceFluctuationRange: 0.15,
  kLineIntervalMinutes: 60,
  announcementThreshold: 0.08,
  maxBuySellRatio: 2
};

export const EXPLORATION_CONFIG = {
  baseDurationHours: 24,
  eventProbability: 0.3,
  meteorStormDamage: 0.15,
  alienBugDamage: 0.2,
  successRate: 0.7
};

export const ALLIANCE_CONFIG = {
  maxMembers: 50,
  spaceStationMaxLevel: 10,
  baseTradeTaxReductionPerLevel: 0.02,
  baseResearchBonusPerLevel: 0.05
};

export const QUEST_CONFIG = {
  escort: {
    baseRewardMultiplier: 1.5,
    dangerLevelMultiplier: 0.2
  },
  invasion: {
    bossBaseHealth: 100000,
    rewardRanking: [0.35, 0.25, 0.15, 0.1, 0.08, 0.07]
  }
};

export const TRADE_CONFIG = {
  suggestedPriceRange: 0.2,
  economicTurmoilProbability: 0.1,
  economicTurmoilDurationHours: 48,
  economicTurmoilPriceChange: 0.25
};
