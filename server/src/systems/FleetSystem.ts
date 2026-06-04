import { Fleet, Ship, ShipType, Player, ResourceType, ExplorationMission, ExplorationEvent, ExplorationResult, ExplorationResultType } from '../types';
import { SHIP_CONFIG, EXPLORATION_CONFIG } from '../constants/gameConfig';
import { generateId, randomInt, randomFloat, clamp } from '../utils';

export class FleetSystem {
  static createShip(type: ShipType, name: string): Ship {
    const config = SHIP_CONFIG[type];
    return {
      id: generateId(),
      type,
      name,
      fuel: config.baseFuel,
      maxFuel: config.baseFuel,
      oxygen: config.baseOxygen,
      maxOxygen: config.baseOxygen,
      power: config.basePower,
      maxPower: config.basePower,
      health: config.baseHealth,
      maxHealth: config.baseHealth,
      status: 'idle'
    };
  }

  static createFleet(name: string, ships: Ship[] = []): Fleet {
    const totalPower = ships.reduce((sum, ship) => sum + ship.power, 0);
    return {
      id: generateId(),
      name,
      ships,
      totalPower,
      progress: 0
    };
  }

  static addShipToFleet(fleet: Fleet, ship: Ship): boolean {
    if (ship.status !== 'idle') {
      return false;
    }
    fleet.ships.push(ship);
    fleet.totalPower = this.calculateFleetPower(fleet);
    return true;
  }

  static removeShipFromFleet(fleet: Fleet, shipId: string): boolean {
    const index = fleet.ships.findIndex(s => s.id === shipId);
    if (index === -1) return false;
    
    const ship = fleet.ships[index];
    if (ship.status !== 'idle') return false;
    
    fleet.ships.splice(index, 1);
    fleet.totalPower = this.calculateFleetPower(fleet);
    return true;
  }

  static calculateFleetPower(fleet: Fleet): number {
    return fleet.ships.reduce((sum, ship) => sum + ship.power, 0);
  }

  static updateFleetStatus(fleet: Fleet): void {
    fleet.totalPower = this.calculateFleetPower(fleet);
  }

  static consumeResources(fleet: Fleet, hours: number): void {
    const fuelConsumption = fleet.ships.reduce((sum, ship) => {
      const config = SHIP_CONFIG[ship.type];
      return sum + config.speed * 0.5;
    }, 0) * hours;

    const oxygenConsumption = fleet.ships.reduce((sum, ship) => {
      return sum + 5;
    }, 0) * hours;

    for (const ship of fleet.ships) {
      ship.fuel = clamp(ship.fuel - fuelConsumption / fleet.ships.length, 0, ship.maxFuel);
      ship.oxygen = clamp(ship.oxygen - oxygenConsumption / fleet.ships.length, 0, ship.maxOxygen);
    }
  }

  static refuelFleet(fleet: Fleet, player: Player): void {
    for (const ship of fleet.ships) {
      const fuelNeeded = ship.maxFuel - ship.fuel;
      const oxygenNeeded = ship.maxOxygen - ship.oxygen;
      
      const fuelCost = fuelNeeded * 0.1;
      const oxygenCost = oxygenNeeded * 0.05;
      
      if (player.resources.energy >= fuelCost + oxygenCost) {
        player.resources.energy -= fuelCost + oxygenCost;
        ship.fuel = ship.maxFuel;
        ship.oxygen = ship.maxOxygen;
      }
    }
  }

  static repairFleet(fleet: Fleet, player: Player): void {
    for (const ship of fleet.ships) {
      const healthNeeded = ship.maxHealth - ship.health;
      const repairCost = healthNeeded * 0.5;
      
      if (player.resources.metal >= repairCost) {
        player.resources.metal -= repairCost;
        ship.health = ship.maxHealth;
      }
    }
  }

  static startExploration(fleet: Fleet, targetSystem: string): ExplorationMission {
    for (const ship of fleet.ships) {
      ship.status = 'exploring';
    }
    fleet.destination = targetSystem;
    fleet.progress = 0;

    return {
      id: generateId(),
      fleetId: fleet.id,
      targetSystem,
      startTime: new Date(),
      duration: EXPLORATION_CONFIG.baseDurationHours,
      events: []
    };
  }

  static updateExploration(
    fleet: Fleet,
    mission: ExplorationMission,
    hoursPassed: number
  ): { completed: boolean; events: ExplorationEvent[] } {
    const newEvents: ExplorationEvent[] = [];
    
    fleet.progress += hoursPassed / mission.duration;
    this.consumeResources(fleet, hoursPassed);

    if (Math.random() < EXPLORATION_CONFIG.eventProbability * hoursPassed) {
      const event = this.generateRandomEvent(fleet);
      newEvents.push(event);
      mission.events.push(event);
    }

    const completed = fleet.progress >= 1;
    if (completed) {
      mission.result = this.generateExplorationResult(fleet);
      for (const ship of fleet.ships) {
        ship.status = 'returning';
      }
    }

    return { completed, events: newEvents };
  }

  private static generateRandomEvent(fleet: Fleet): ExplorationEvent {
    const eventTypes = ['meteorStorm', 'alienBugAttack'] as const;
    const eventType = eventTypes[randomInt(0, 1)];
    
    let damage: number;
    let description: string;

    if (eventType === 'meteorStorm') {
      damage = EXPLORATION_CONFIG.meteorStormDamage;
      description = '遭遇陨石风暴！';
    } else {
      damage = EXPLORATION_CONFIG.alienBugDamage;
      description = '遭遇外星虫族袭击！';
    }

    for (const ship of fleet.ships) {
      const shipDamage = ship.maxHealth * damage * randomFloat(0.5, 1.5);
      ship.health = clamp(ship.health - shipDamage, 0, ship.maxHealth);
    }

    return {
      timestamp: new Date(),
      type: eventType,
      description,
      damages: fleet.ships.reduce((sum, s) => sum + (s.maxHealth * damage), 0)
    };
  }

  private static generateExplorationResult(fleet: Fleet): ExplorationResult {
    const roll = Math.random();
    let type: ExplorationResultType;
    let description: string;
    let rewards: { type: ResourceType; amount: number }[] = [];

    if (roll < 0.25) {
      type = 'mineralPlanet';
      description = '发现了一颗富含矿物的星球！';
      rewards = [
        { type: 'metal', amount: Math.floor(randomInt(500, 2000)) },
        { type: 'crystal', amount: Math.floor(randomInt(200, 800)) }
      ];
    } else if (roll < 0.45) {
      type = 'alienRuins';
      description = '发现了外星遗迹，获得了珍贵的晶体！';
      rewards = [
        { type: 'crystal', amount: Math.floor(randomInt(500, 1500)) },
        { type: 'energy', amount: Math.floor(randomInt(1000, 3000)) }
      ];
    } else if (roll < 0.6) {
      type = 'pirateHideout';
      description = '发现了海盗窝点，在战斗中缴获了资源！';
      rewards = [
        { type: 'metal', amount: Math.floor(randomInt(300, 1000)) },
        { type: 'crystal', amount: Math.floor(randomInt(100, 400)) },
        { type: 'energy', amount: Math.floor(randomInt(500, 1500)) }
      ];
    } else {
      type = 'empty';
      description = '这片星域空无一物...';
      rewards = [];
    }

    return { type, description, rewards };
  }

  static completeExploration(fleet: Fleet, player: Player, result: ExplorationResult): void {
    for (const ship of fleet.ships) {
      ship.status = 'idle';
    }
    fleet.destination = undefined;
    fleet.progress = 0;

    for (const reward of result.rewards) {
      player.resources[reward.type] += reward.amount;
    }
  }

  static calculateBattlePower(fleet: Fleet, weaponTechLevel: number = 0): number {
    const techBonus = 1 + weaponTechLevel * 0.15;
    return fleet.totalPower * techBonus;
  }

  static autoBattle(
    attackerFleet: Fleet,
    defenderFleet: Fleet,
    attackerTechLevel: number = 0,
    defenderTechLevel: number = 0
  ): {
    winner: 'attacker' | 'defender' | 'draw';
    attackerDamage: number;
    defenderDamage: number;
    logs: string[];
  } {
    const logs: string[] = [];
    const attackerPower = this.calculateBattlePower(attackerFleet, attackerTechLevel);
    const defenderPower = this.calculateBattlePower(defenderFleet, defenderTechLevel);

    logs.push(`攻击方战力: ${attackerPower.toFixed(0)} (科技加成: +${attackerTechLevel * 15}%)`);
    logs.push(`防守方战力: ${defenderPower.toFixed(0)} (科技加成: +${defenderTechLevel * 15}%)`);

    const powerRatio = attackerPower / (attackerPower + defenderPower);
    const attackerWinProbability = clamp(powerRatio * 1.2, 0.3, 0.8);

    const roll = Math.random();
    let winner: 'attacker' | 'defender' | 'draw';

    if (Math.abs(roll - attackerWinProbability) < 0.1) {
      winner = 'draw';
      logs.push('战斗陷入胶着状态，最终以平局告终');
    } else if (roll < attackerWinProbability) {
      winner = 'attacker';
      logs.push('攻击方取得了战斗胜利！');
    } else {
      winner = 'defender';
      logs.push('防守方成功击退了进攻！');
    }

    const damageRatio = winner === 'draw' ? 0.4 : winner === 'attacker' ? 0.3 : 0.6;
    const attackerDamage = defenderPower * damageRatio * randomFloat(0.8, 1.2);
    const defenderDamage = attackerPower * damageRatio * randomFloat(0.8, 1.2);

    this.applyDamage(attackerFleet, attackerDamage);
    this.applyDamage(defenderFleet, defenderDamage);

    logs.push(`攻击方受到 ${attackerDamage.toFixed(0)} 点伤害`);
    logs.push(`防守方受到 ${defenderDamage.toFixed(0)} 点伤害`);

    return { winner, attackerDamage, defenderDamage, logs };
  }

  private static applyDamage(fleet: Fleet, totalDamage: number): void {
    const damagePerShip = totalDamage / fleet.ships.length;
    
    for (const ship of fleet.ships) {
      const actualDamage = damagePerShip * randomFloat(0.8, 1.2);
      ship.health = clamp(ship.health - actualDamage, 0, ship.maxHealth);
    }

    fleet.ships = fleet.ships.filter(ship => ship.health > 0);
    this.updateFleetStatus(fleet);
  }

  static getFleetStatusSummary(fleet: Fleet): string {
    const statusCounts = {
      idle: 0,
      exploring: 0,
      fighting: 0,
      trading: 0,
      returning: 0
    };

    for (const ship of fleet.ships) {
      statusCounts[ship.status]++;
    }

    return `舰队 ${fleet.name}: 总战力 ${fleet.totalPower.toFixed(0)}, 舰船 ${fleet.ships.length} 艘 (待命:${statusCounts.idle}, 探索中:${statusCounts.exploring}, 战斗中:${statusCounts.fighting})`;
  }
}
