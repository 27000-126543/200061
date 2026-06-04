import { Colony, Building, BuildingType, ResourceNode, ResourceType, Position, Player } from '../types';
import { BUILDING_CONFIG } from '../constants/gameConfig';
import { generateId, calculateDistance, randomInt, randomFloat, clamp } from '../utils';

export class ColonySystem {
  private static readonly GRID_SIZE = 20;
  private static readonly RESOURCE_NODE_COUNT = 8;
  private static readonly MAX_DISTANCE_EFFECT = 5;

  static createColony(playerId: string, name: string, position: Position): Colony {
    const resourceNodes = this.generateResourceNodes();
    
    return {
      id: generateId(),
      name,
      playerId,
      position,
      buildings: [],
      resourceNodes,
      population: 10,
      maxPopulation: 50,
      overallEfficiency: 1.0
    };
  }

  private static generateResourceNodes(): ResourceNode[] {
    const nodes: ResourceNode[] = [];
    const types: ResourceType[] = ['metal', 'crystal', 'energy'];
    
    for (let i = 0; i < this.RESOURCE_NODE_COUNT; i++) {
      const type = types[randomInt(0, 2)];
      nodes.push({
        id: generateId(),
        type,
        position: {
          x: randomInt(0, this.GRID_SIZE - 1),
          y: randomInt(0, this.GRID_SIZE - 1)
        },
        richness: randomFloat(0.5, 1.5)
      });
    }
    
    return nodes;
  }

  static canPlaceBuilding(
    colony: Colony,
    buildingType: BuildingType,
    position: Position,
    player: Player
  ): { canPlace: boolean; reason?: string } {
    const config = BUILDING_CONFIG[buildingType];
    const { width, height } = config.size;

    if (position.x < 0 || position.y < 0 ||
        position.x + width > this.GRID_SIZE ||
        position.y + height > this.GRID_SIZE) {
      return { canPlace: false, reason: '建筑超出殖民地边界' };
    }

    for (const existing of colony.buildings) {
      const existingSize = BUILDING_CONFIG[existing.type].size;
      if (this.buildingsOverlap(
        position, { width, height },
        existing.position, existingSize
      )) {
        return { canPlace: false, reason: '与其他建筑重叠' };
      }
    }

    for (const [resource, cost] of Object.entries(config.baseCost)) {
      if (player.resources[resource as ResourceType] < cost) {
        return { canPlace: false, reason: `${resource}资源不足` };
      }
    }

    return { canPlace: true };
  }

  private static buildingsOverlap(
    pos1: Position, size1: { width: number; height: number },
    pos2: Position, size2: { width: number; height: number }
  ): boolean {
    return !(
      pos1.x + size1.width <= pos2.x ||
      pos2.x + size2.width <= pos1.x ||
      pos1.y + size1.height <= pos2.y ||
      pos2.y + size2.height <= pos1.y
    );
  }

  static placeBuilding(
    colony: Colony,
    buildingType: BuildingType,
    position: Position,
    player: Player
  ): Building | null {
    const check = this.canPlaceBuilding(colony, buildingType, position, player);
    if (!check.canPlace) {
      console.log(`无法放置建筑: ${check.reason}`);
      return null;
    }

    const config = BUILDING_CONFIG[buildingType];
    
    for (const [resource, cost] of Object.entries(config.baseCost)) {
      player.resources[resource as ResourceType] -= cost;
    }

    const efficiency = this.calculateBuildingEfficiency(colony, buildingType, position);

    const building: Building = {
      id: generateId(),
      type: buildingType,
      level: 1,
      position,
      efficiency
    };

    colony.buildings.push(building);
    this.updateColonyStats(colony);

    return building;
  }

  static calculateBuildingEfficiency(
    colony: Colony,
    buildingType: BuildingType,
    position: Position
  ): number {
    let efficiency = 1.0;
    const centerPos = { x: position.x + 0.5, y: position.y + 0.5 };

    for (const node of colony.resourceNodes) {
      const distance = calculateDistance(centerPos, node.position);
      
      if (distance <= this.MAX_DISTANCE_EFFECT) {
        const isMatchingResource = this.isResourceMatching(buildingType, node.type);
        if (isMatchingResource) {
          const distanceBonus = (1 - distance / this.MAX_DISTANCE_EFFECT) * 0.3;
          efficiency += distanceBonus * node.richness;
        }
      }
    }

    let adjacentBonus = 0;
    for (const existing of colony.buildings) {
      const existingCenter = {
        x: existing.position.x + 0.5,
        y: existing.position.y + 0.5
      };
      const distance = calculateDistance(centerPos, existingCenter);
      if (distance < 3 && distance > 0) {
        adjacentBonus += 0.05;
      }
    }
    efficiency += Math.min(adjacentBonus, 0.2);

    return clamp(efficiency, 0.5, 2.0);
  }

  private static isResourceMatching(buildingType: BuildingType, resourceType: ResourceType): boolean {
    const matching: Record<BuildingType, ResourceType[]> = {
      powerStation: ['energy'],
      mine: ['metal'],
      factory: ['crystal', 'metal'],
      residential: []
    };
    return matching[buildingType].includes(resourceType);
  }

  static calculateProduction(colony: Colony, techLevels: Record<string, number>): Record<ResourceType, number> {
    const production: Record<ResourceType, number> = {
      energy: 0,
      metal: 0,
      crystal: 0
    };

    const colonizationBonus = 1 + (techLevels.colonization || 0) * 0.08;
    const energyBonus = 1 + (techLevels.energy || 0) * 0.1;

    for (const building of colony.buildings) {
      const config = BUILDING_CONFIG[building.type];
      const levelMultiplier = 1 + (building.level - 1) * 0.5;
      
      for (const [resource, baseAmount] of Object.entries(config.baseProduction)) {
        let amount = baseAmount * building.efficiency * levelMultiplier * colonizationBonus;
        
        if (resource === 'energy' && baseAmount > 0) {
          amount *= energyBonus;
        }
        
        production[resource as ResourceType] += amount;
      }
    }

    return production;
  }

  static upgradeBuilding(colony: Colony, buildingId: string): boolean {
    const building = colony.buildings.find(b => b.id === buildingId);
    if (!building) return false;

    building.level++;
    building.efficiency = this.calculateBuildingEfficiency(
      colony,
      building.type,
      building.position
    );

    this.updateColonyStats(colony);
    return true;
  }

  static removeBuilding(colony: Colony, buildingId: string): boolean {
    const index = colony.buildings.findIndex(b => b.id === buildingId);
    if (index === -1) return false;

    colony.buildings.splice(index, 1);
    this.updateColonyStats(colony);
    return true;
  }

  private static updateColonyStats(colony: Colony): void {
    const residentialCount = colony.buildings.filter(
      b => b.type === 'residential'
    ).length;
    colony.maxPopulation = 50 + residentialCount * 100;

    let totalEfficiency = 0;
    for (const building of colony.buildings) {
      totalEfficiency += building.efficiency;
    }
    colony.overallEfficiency = colony.buildings.length > 0
      ? totalEfficiency / colony.buildings.length
      : 1.0;
  }

  static getColonyAerialView(colony: Colony): string[][] {
    const grid: string[][] = Array(this.GRID_SIZE).fill(null).map(() =>
      Array(this.GRID_SIZE).fill('.')
    );

    for (const node of colony.resourceNodes) {
      const symbol = node.type === 'metal' ? 'M' : node.type === 'crystal' ? 'C' : 'E';
      if (grid[node.position.y] && grid[node.position.y][node.position.x] !== undefined) {
        grid[node.position.y][node.position.x] = symbol;
      }
    }

    for (const building of colony.buildings) {
      const config = BUILDING_CONFIG[building.type];
      const symbol = building.type === 'powerStation' ? '⚡' :
                     building.type === 'mine' ? '⛏' :
                     building.type === 'factory' ? '🏭' : '🏠';
      
      for (let dy = 0; dy < config.size.height; dy++) {
        for (let dx = 0; dx < config.size.width; dx++) {
          const y = building.position.y + dy;
          const x = building.position.x + dx;
          if (grid[y] && grid[y][x] !== undefined) {
            grid[y][x] = symbol;
          }
        }
      }
    }

    return grid;
  }
}
