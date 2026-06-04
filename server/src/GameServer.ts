import { Player, ResourceType } from './types';
import { Announcement } from './types/auth';
import { ColonySystem } from './systems/ColonySystem';
import { FleetSystem } from './systems/FleetSystem';
import { MarketSystem } from './systems/MarketSystem';
import { AllianceSystem } from './systems/AllianceSystem';
import { TechSystem } from './systems/TechSystem';
import { QuestSystem } from './systems/QuestSystem';
import { LeaderboardSystem } from './systems/LeaderboardSystem';
import { ReportSystem } from './systems/ReportSystem';
import { PlayerTradeSystem } from './systems/PlayerTradeSystem';
import { Database } from './database/Database';
import { generateId, formatNumber } from './utils';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

interface GameData {
  players: Record<string, Player>;
  gameTime: number;
  lastTickTime: string;
}

export class GameServer {
  private playerDB: Database<GameData>;
  private marketSystem: MarketSystem;
  private allianceSystem: AllianceSystem;
  private questSystem: QuestSystem;
  private leaderboardSystem: LeaderboardSystem;
  private playerTradeSystem: PlayerTradeSystem;
  private tickInterval: NodeJS.Timeout | null = null;
  private announcementCallback: ((announcement: Announcement) => void) | null = null;
  private playerUpdateCallback: ((playerId: string, player: Player) => void) | null = null;

  private readonly TICK_INTERVAL_MS = 5000;
  private readonly TICK_HOURS = 1;

  constructor() {
    this.playerDB = new Database<GameData>('players.json', {
      players: {},
      gameTime: 0,
      lastTickTime: new Date().toISOString()
    });

    this.marketSystem = new MarketSystem();
    this.allianceSystem = new AllianceSystem();
    this.questSystem = new QuestSystem();
    this.leaderboardSystem = new LeaderboardSystem(this.allianceSystem, this.marketSystem);
    this.playerTradeSystem = new PlayerTradeSystem(this.marketSystem);

    this.loadPlayersToLeaderboard();
  }

  private loadPlayersToLeaderboard(): void {
    const data = this.playerDB.getData();
    for (const player of Object.values(data.players)) {
      this.leaderboardSystem.addPlayer(player);
    }
  }

  setAnnouncementCallback(callback: (announcement: Announcement) => void): void {
    this.announcementCallback = callback;
  }

  setPlayerUpdateCallback(callback: (playerId: string, player: Player) => void): void {
    this.playerUpdateCallback = callback;
  }

  createPlayer(userId: string, username: string): Player {
    const data = this.playerDB.getData();
    
    if (Object.values(data.players).find(p => p.userId === userId)) {
      throw new Error('该用户已创建玩家');
    }

    const player: Player = {
      id: generateId(),
      userId,
      name: username,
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

    const colony = ColonySystem.createColony(
      player.id,
      `${username}的首个殖民地`,
      { x: Math.random() * 100, y: Math.random() * 100 }
    );
    player.colonies.push(colony);

    const initialFleet = FleetSystem.createFleet('第一舰队');
    player.fleets.push(initialFleet);

    data.players[player.id] = player;
    this.playerDB.setData(data);

    this.leaderboardSystem.addPlayer(player);

    this.broadcastAnnouncement('info', `新玩家 ${username} 加入了星际殖民！`);

    return player;
  }

  getPlayerByUserId(userId: string): Player | null {
    const data = this.playerDB.getData();
    return Object.values(data.players).find(p => p.userId === userId) || null;
  }

  getPlayer(playerId: string): Player | null {
    const data = this.playerDB.getData();
    return data.players[playerId] || null;
  }

  getAllPlayers(): Player[] {
    const data = this.playerDB.getData();
    return Object.values(data.players);
  }

  savePlayer(player: Player): void {
    const data = this.playerDB.getData();
    data.players[player.id] = player;
    this.playerDB.setData(data);

    if (this.playerUpdateCallback) {
      this.playerUpdateCallback(player.userId, player);
    }
  }

  startGameLoop(): void {
    if (this.tickInterval) {
      return;
    }

    console.log('游戏主循环已启动');
    this.tickInterval = setInterval(() => this.tick(), this.TICK_INTERVAL_MS);
  }

  stopGameLoop(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
      console.log('游戏主循环已停止');
    }
  }

  private tick(): void {
    const data = this.playerDB.getData();
    data.gameTime += this.TICK_HOURS;
    data.lastTickTime = new Date().toISOString();

    for (const player of Object.values(data.players)) {
      this.processPlayerTick(player, this.TICK_HOURS);
    }

    this.marketSystem.simulateMarketActivity();

    const marketAnnouncements = this.marketSystem.getAnnouncements();
    for (const msg of marketAnnouncements) {
      this.broadcastAnnouncement('market', msg);
    }
    this.marketSystem.clearAnnouncements();

    if (Math.random() < 0.02) {
      this.triggerRandomEvent();
    }

    this.playerDB.setData(data);
  }

  private processPlayerTick(player: Player, hours: number): void {
    for (const colony of player.colonies) {
      const production = ColonySystem.calculateProduction(colony, player.technologies);
      player.resources.energy += production.energy * hours;
      player.resources.metal += production.metal * hours;
      player.resources.crystal += production.crystal * hours;
    }
  }

  private triggerRandomEvent(): void {
    const events = [
      { type: 'info', msg: '【宇宙新闻】科学家发现了新的虫洞，探索更加安全了！' },
      { type: 'event', msg: '【特殊事件】太空商人出现在星际市场，带来了稀有物资！' },
      { type: 'warning', msg: '【警告】检测到虫族活动迹象，请各位玩家做好准备！' }
    ];
    const event = events[Math.floor(Math.random() * events.length)];
    this.broadcastAnnouncement(event.type as any, event.msg);
  }

  getGameTime(): number {
    const data = this.playerDB.getData();
    return data.gameTime;
  }

  broadcastAnnouncement(type: 'info' | 'warning' | 'event' | 'market', message: string): void {
    const announcement: Announcement = {
      id: uuidv4(),
      type,
      message,
      timestamp: new Date().toISOString()
    };

    if (this.announcementCallback) {
      this.announcementCallback(announcement);
    }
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

  async generatePlayerReport(playerId: string, outputDir: string): Promise<string | null> {
    const player = this.getPlayer(playerId);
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
    const player = this.getPlayer(playerId);
    if (!player) return '玩家不存在';

    let status = `=== 玩家 ${player.name} 状态 ===\n`;
    status += `游戏时间: ${this.getGameTime()} 小时\n\n`;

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
