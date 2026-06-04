import { EscortQuest, InvasionQuest, Player, Fleet, ResourceType, Resource } from '../types';
import { QUEST_CONFIG } from '../constants/gameConfig';
import { generateId, randomInt, randomFloat } from '../utils';
import { FleetSystem } from './FleetSystem';

export class QuestSystem {
  private escortQuests: Map<string, EscortQuest> = new Map();
  private invasionQuest: InvasionQuest | null = null;

  createEscortQuest(
    name: string,
    description: string,
    cargo: Resource[],
    destination: string,
    dangerLevel: number,
    durationHours: number
  ): EscortQuest {
    const quest: EscortQuest = {
      id: generateId(),
      type: 'escort',
      name,
      description,
      startTime: new Date(),
      endTime: new Date(Date.now() + durationHours * 60 * 60 * 1000),
      participants: [],
      rewards: this.calculateEscortRewards(cargo, dangerLevel),
      status: 'active',
      cargo,
      destination,
      dangerLevel
    };

    this.escortQuests.set(quest.id, quest);
    return quest;
  }

  private calculateEscortRewards(cargo: Resource[], dangerLevel: number): Resource[] {
    const rewards: Resource[] = [];
    const multiplier = QUEST_CONFIG.escort.baseRewardMultiplier +
      dangerLevel * QUEST_CONFIG.escort.dangerLevelMultiplier;

    for (const item of cargo) {
      rewards.push({
        type: item.type,
        amount: Math.floor(item.amount * multiplier)
      });
    }

    return rewards;
  }

  startInvasionQuest(
    name: string,
    description: string,
    durationHours: number,
    playerCount: number
  ): InvasionQuest {
    const bossHealth = QUEST_CONFIG.invasion.bossBaseHealth * (1 + playerCount * 0.1);

    this.invasionQuest = {
      id: generateId(),
      type: 'invasion',
      name,
      description,
      startTime: new Date(),
      endTime: new Date(Date.now() + durationHours * 60 * 60 * 1000),
      participants: [],
      rewards: [],
      status: 'active',
      bossHealth,
      bossMaxHealth: bossHealth,
      damageRanking: []
    };

    return this.invasionQuest;
  }

  joinEscortQuest(questId: string, playerId: string): boolean {
    const quest = this.escortQuests.get(questId);
    if (!quest || quest.status !== 'active') return false;
    if (quest.participants.includes(playerId)) return false;

    quest.participants.push(playerId);
    return true;
  }

  joinInvasionQuest(playerId: string): boolean {
    if (!this.invasionQuest || this.invasionQuest.status !== 'active') return false;
    if (this.invasionQuest.participants.includes(playerId)) return false;

    this.invasionQuest.participants.push(playerId);
    this.invasionQuest.damageRanking.push({ playerId, damage: 0 });
    return true;
  }

  processEscortQuest(
    questId: string,
    playerFleets: Fleet[],
    hoursPassed: number
  ): { completed: boolean; success: boolean; events: string[] } {
    const quest = this.escortQuests.get(questId);
    if (!quest || quest.status !== 'active') {
      return { completed: false, success: false, events: [] };
    }

    const events: string[] = [];
    const totalPower = playerFleets.reduce(
      (sum, fleet) => sum + FleetSystem.calculateFleetPower(fleet),
      0
    );

    if (Math.random() < quest.dangerLevel * 0.2 * hoursPassed) {
      const piratePower = randomInt(500, 1500) * quest.dangerLevel;
      events.push(`遭遇海盗袭击！敌方战力: ${piratePower.toFixed(0)}`);

      if (totalPower > piratePower) {
        events.push('成功击退海盗！');
      } else {
        const damage = (piratePower - totalPower) * 0.1;
        events.push(`战斗失利，损失 ${damage.toFixed(0)} 战力`);
        for (const fleet of playerFleets) {
          FleetSystem.autoBattle(fleet, FleetSystem.createFleet('dummy'), 0, 0);
        }
      }
    }

    const timeProgress = (Date.now() - quest.startTime.getTime()) /
      (quest.endTime.getTime() - quest.startTime.getTime());

    if (timeProgress >= 1) {
      quest.status = 'completed';
      return { completed: true, success: true, events };
    }

    return { completed: false, success: false, events };
  }

  attackBoss(playerId: string, playerFleets: Fleet[], weaponTechLevel: number): number {
    if (!this.invasionQuest || this.invasionQuest.status !== 'active') {
      return 0;
    }

    const totalPower = playerFleets.reduce(
      (sum, fleet) => sum + FleetSystem.calculateBattlePower(fleet, weaponTechLevel),
      0
    );

    const damage = totalPower * randomFloat(0.8, 1.2);
    this.invasionQuest.bossHealth = Math.max(0, this.invasionQuest.bossHealth - damage);

    const rankingEntry = this.invasionQuest.damageRanking.find(r => r.playerId === playerId);
    if (rankingEntry) {
      rankingEntry.damage += damage;
    }

    if (this.invasionQuest.bossHealth <= 0) {
      this.completeInvasionQuest();
    }

    return damage;
  }

  private completeInvasionQuest(): void {
    if (!this.invasionQuest) return;

    this.invasionQuest.status = 'completed';
    this.invasionQuest.damageRanking.sort((a, b) => b.damage - a.damage);

    const totalRewards: Record<ResourceType, number> = {
      energy: 50000,
      metal: 30000,
      crystal: 15000
    };

    for (let i = 0; i < Math.min(this.invasionQuest.damageRanking.length, 6); i++) {
      const ranking = this.invasionQuest.damageRanking[i];
      const rewardRatio = QUEST_CONFIG.invasion.rewardRanking[i] || 0.05;

      for (const [resource, amount] of Object.entries(totalRewards)) {
        this.invasionQuest.rewards.push({
          type: resource as ResourceType,
          amount: Math.floor(amount * rewardRatio)
        });
      }
    }
  }

  getEscortQuest(questId: string): EscortQuest | undefined {
    return this.escortQuests.get(questId);
  }

  getActiveEscortQuests(): EscortQuest[] {
    return Array.from(this.escortQuests.values()).filter(q => q.status === 'active');
  }

  getInvasionQuest(): InvasionQuest | null {
    return this.invasionQuest;
  }

  getInvasionRanking(): { playerId: string; damage: number; rank: number }[] {
    if (!this.invasionQuest) return [];

    return this.invasionQuest.damageRanking
      .sort((a, b) => b.damage - a.damage)
      .map((entry, index) => ({
        ...entry,
        rank: index + 1
      }));
  }

  claimInvasionRewards(playerId: string, player: Player): Resource[] | null {
    if (!this.invasionQuest || this.invasionQuest.status !== 'completed') {
      return null;
    }

    const rank = this.invasionQuest.damageRanking.findIndex(r => r.playerId === playerId);
    if (rank === -1 || rank >= 6) return null;

    const rewards: Resource[] = [];
    const totalRewards: Record<ResourceType, number> = {
      energy: 50000,
      metal: 30000,
      crystal: 15000
    };

    const rewardRatio = QUEST_CONFIG.invasion.rewardRanking[rank] || 0.05;

    for (const [resource, amount] of Object.entries(totalRewards)) {
      const rewardAmount = Math.floor(amount * rewardRatio);
      player.resources[resource as ResourceType] += rewardAmount;
      rewards.push({
        type: resource as ResourceType,
        amount: rewardAmount
      });
    }

    return rewards;
  }

  generateWeeklyEscortQuests(): EscortQuest[] {
    const quests: EscortQuest[] = [];
    const destinations = ['阿尔法星系', '贝塔星区', '伽马星云', '德尔塔前线'];

    for (let i = 0; i < 3; i++) {
      const cargo: Resource[] = [
        { type: 'energy', amount: randomInt(500, 2000) },
        { type: 'metal', amount: randomInt(300, 1500) },
        { type: 'crystal', amount: randomInt(100, 500) }
      ];

      const quest = this.createEscortQuest(
        `星际商路护送 #${i + 1}`,
        `护送物资前往${destinations[i]}，危险等级 ${i + 1}`,
        cargo,
        destinations[i],
        i + 1,
        24
      );

      quests.push(quest);
    }

    return quests;
  }

  getEscortRewards(questId: string, player: Player): Resource[] | null {
    const quest = this.escortQuests.get(questId);
    if (!quest || quest.status !== 'completed') return null;

    for (const reward of quest.rewards) {
      player.resources[reward.type] += reward.amount;
    }

    return quest.rewards;
  }
}
