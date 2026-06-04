import { Player, ResourceType } from './types';
import { ColonySystem } from './systems/ColonySystem';
import { FleetSystem } from './systems/FleetSystem';
import { MarketSystem } from './systems/MarketSystem';
import { AllianceSystem } from './systems/AllianceSystem';
import { TechSystem } from './systems/TechSystem';
import { QuestSystem } from './systems/QuestSystem';
import { LeaderboardSystem } from './systems/LeaderboardSystem';
import { ReportSystem } from './systems/ReportSystem';
import { PlayerTradeSystem } from './systems/PlayerTradeSystem';
import { generateId, formatNumber } from './utils';
import * as path from 'path';

export class GameServer {
  private players: Map<string, Player> = new Map();
  private marketSystem: MarketSystem;
  private allianceSystem: AllianceSystem;
  private questSystem: QuestSystem;
  private leaderboardSystem: LeaderboardSystem;
  private playerTradeSystem: PlayerTradeSystem;
  private gameTime: number = 0;
  private announcements: string[] = [];

  constructor() {
    this.marketSystem = new MarketSystem();
    this.allianceSystem = new AllianceSystem();
    this.questSystem = new QuestSystem();
    this.leaderboardSystem = new LeaderboardSystem(this.allianceSystem, this.marketSystem);
    this.playerTradeSystem = new PlayerTradeSystem(this.marketSystem);
  }

  createPlayer(name: string): Player {
    const player: Player = {
      id: generateId(),
      name,
      colonies: [],
      fleets: [],
      resources: {
        energy: 10000,
        metal: 5000,
        crystal: 2000
      },
      technologies: {
        energy: 0,
        weapon: 0,
        colonization: 0,
        trade: 0
      },
      tradeHistory: []
    };

    this.players.set(player.id, player);
    this.leaderboardSystem.addPlayer(player);

    const colony = ColonySystem.createColony(
      player.id,
      `${name}的首个殖民地`,
      { x: Math.random() * 100, y: Math.random() * 100 }
    );
    player.colonies.push(colony);

    const initialFleet = FleetSystem.createFleet('第一舰队');
    player.fleets.push(initialFleet);

    return player;
  }

  getPlayer(playerId: string): Player | undefined {
    return this.players.get(playerId);
  }

  getAllPlayers(): Player[] {
    return Array.from(this.players.values());
  }

  tick(hours: number = 1): void {
    this.gameTime += hours;

    for (const player of this.players.values()) {
      for (const colony of player.colonies) {
        const production = ColonySystem.calculateProduction(colony, player.technologies);
        player.resources.energy += production.energy * hours;
        player.resources.metal += production.metal * hours;
        player.resources.crystal += production.crystal * hours;
      }
    }

    this.marketSystem.simulateMarketActivity();

    const marketAnnouncements = this.marketSystem.getAnnouncements();
    this.announcements.push(...marketAnnouncements);
    this.marketSystem.clearAnnouncements();
  }

  getGameTime(): number {
    return this.gameTime;
  }

  getMarketSystem(): MarketSystem {
    return this.marketSystem;
  }

  getAllianceSystem(): AllianceSystem {
    return this.allianceSystem;
  }

  getQuestSystem(): QuestSystem {
    return this.questSystem;
  }

  getLeaderboardSystem(): LeaderboardSystem {
    return this.leaderboardSystem;
  }

  getPlayerTradeSystem(): PlayerTradeSystem {
    return this.playerTradeSystem;
  }

  addAnnouncement(message: string): void {
    this.announcements.push(message);
  }

  getAnnouncements(): string[] {
    return [...this.announcements];
  }

  clearAnnouncements(): void {
    this.announcements = [];
  }

  async generatePlayerReport(playerId: string, outputDir: string): Promise<string | null> {
    const player = this.players.get(playerId);
    if (!player) return null;

    const priceTrends: Record<ResourceType, any[]> = {
      energy: this.marketSystem.getKLineData('energy', 50),
      metal: this.marketSystem.getKLineData('metal', 50),
      crystal: this.marketSystem.getKLineData('crystal', 50)
    };

    const rankings = this.leaderboardSystem.getAllLeaderboards(10);
    const outputPath = path.join(outputDir, `${player.name}_report.pdf`);

    await ReportSystem.generatePlayerReport(player, priceTrends, rankings, outputPath);
    return outputPath;
  }

  getPlayerStatus(playerId: string): string {
    const player = this.players.get(playerId);
    if (!player) return '玩家不存在';

    let status = `=== 玩家 ${player.name} 状态 ===\n`;
    status += `游戏时间: ${this.gameTime} 小时\n\n`;

    status += '资源:\n';
    status += `  能源: ${formatNumber(player.resources.energy)}\n`;
    status += `  金属: ${formatNumber(player.resources.metal)}\n`;
    status += `  晶体: ${formatNumber(player.resources.crystal)}\n\n`;

    status += `殖民地: ${player.colonies.length} 个\n`;
    status += `舰队: ${player.fleets.length} 支\n`;

    let totalProduction = { energy: 0, metal: 0, crystal: 0 };
    for (const colony of player.colonies) {
      const prod = ColonySystem.calculateProduction(colony, player.technologies);
      totalProduction.energy += prod.energy;
      totalProduction.metal += prod.metal;
      totalProduction.crystal += prod.crystal;
    }

    status += '\n每小时产出:\n';
    status += `  能源: ${formatNumber(totalProduction.energy)}\n`;
    status += `  金属: ${formatNumber(totalProduction.metal)}\n`;
    status += `  晶体: ${formatNumber(totalProduction.crystal)}\n`;

    return status;
  }
}
