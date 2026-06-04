import { TechType, Player, ResourceType } from '../types';
import { TECH_CONFIG } from '../constants/gameConfig';

export class TechSystem {
  static getResearchCost(techType: TechType, currentLevel: number): Record<ResourceType, number> {
    const config = TECH_CONFIG[techType];
    const multiplier = Math.pow(config.costMultiplier, currentLevel);
    
    return {
      energy: Math.floor(config.baseCost.energy * multiplier),
      metal: Math.floor(config.baseCost.metal * multiplier),
      crystal: Math.floor(config.baseCost.crystal * multiplier)
    };
  }

  static canResearch(player: Player, techType: TechType): boolean {
    const currentLevel = player.technologies[techType];
    if (currentLevel >= 10) return false;

    const cost = this.getResearchCost(techType, currentLevel);
    
    return (
      player.resources.energy >= cost.energy &&
      player.resources.metal >= cost.metal &&
      player.resources.crystal >= cost.crystal
    );
  }

  static researchTech(player: Player, techType: TechType, allianceResearchBonus: number = 0): boolean {
    if (!this.canResearch(player, techType)) {
      return false;
    }

    const currentLevel = player.technologies[techType];
    const cost = this.getResearchCost(techType, currentLevel);

    player.resources.energy -= cost.energy;
    player.resources.metal -= cost.metal;
    player.resources.crystal -= cost.crystal;

    player.technologies[techType]++;

    return true;
  }

  static getTechEffect(techType: TechType, level: number): string {
    const config = TECH_CONFIG[techType];
    return `等级 ${level}: ${config.effectPerLevel} (累计加成: +${(level * 100 * parseFloat(config.effectPerLevel.match(/[\d.]+/)?.[0] || '0.1')).toFixed(0)}%)`;
  }

  static getTechName(techType: TechType): string {
    return TECH_CONFIG[techType].name;
  }

  static getTechDescription(techType: TechType): string {
    return TECH_CONFIG[techType].description;
  }

  static calculateAllTechBonuses(player: Player): {
    energyBonus: number;
    weaponBonus: number;
    colonizationBonus: number;
    tradeBonus: number;
  } {
    return {
      energyBonus: 1 + player.technologies.energy * 0.1,
      weaponBonus: 1 + player.technologies.weapon * 0.15,
      colonizationBonus: 1 + player.technologies.colonization * 0.08,
      tradeBonus: 1 - player.technologies.trade * 0.05
    };
  }

  static getTechSummary(player: Player): string {
    let summary = '=== 科技树等级 ===\n';
    for (const techType of ['energy', 'weapon', 'colonization', 'trade'] as TechType[]) {
      const level = player.technologies[techType];
      summary += `${this.getTechName(techType)}: ${level} 级\n`;
    }
    return summary;
  }
}
