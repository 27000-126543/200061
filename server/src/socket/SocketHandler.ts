import { Server, Socket } from 'socket.io';
import { GameServer } from '../GameServer';
import { AuthService } from '../services/AuthService';
import { ColonySystem } from '../systems/ColonySystem';
import { FleetSystem } from '../systems/FleetSystem';
import { TechSystem } from '../systems/TechSystem';
import { BuildingType, ShipType, TechType, ResourceType, ExplorationMission } from '../types';
import { Announcement } from '../types/auth';

export class SocketHandler {
  private io: Server;
  private gameServer: GameServer;
  private authService: AuthService;
  private onlineUsers: Map<string, string> = new Map();

  constructor(io: Server, gameServer: GameServer, authService: AuthService) {
    this.io = io;
    this.gameServer = gameServer;
    this.authService = authService;

    this.gameServer.setAnnouncementCallback((announcement) => {
      this.broadcastAnnouncement(announcement);
    });

    this.gameServer.setPlayerUpdateCallback((userId, player) => {
      this.sendPlayerUpdate(userId, player);
    });
  }

  handleConnection(socket: Socket): void {
    console.log(`客户端连接: ${socket.id}`);

    socket.on('auth:login', async (data) => {
      await this.handleLogin(socket, data);
    });

    socket.on('auth:register', async (data) => {
      await this.handleRegister(socket, data);
    });

    socket.on('auth:logout', () => {
      this.handleLogout(socket);
    });

    socket.on('game:getState', () => {
      this.handleGetState(socket);
    });

    socket.on('colony:placeBuilding', (data) => {
      this.handlePlaceBuilding(socket, data);
    });

    socket.on('colony:getAerialView', (data) => {
      this.handleGetAerialView(socket, data);
    });

    socket.on('fleet:createShip', (data) => {
      this.handleCreateShip(socket, data);
    });

    socket.on('fleet:createFleet', (data) => {
      this.handleCreateFleet(socket, data);
    });

    socket.on('fleet:addShipToFleet', (data) => {
      this.handleAddShipToFleet(socket, data);
    });

    socket.on('fleet:startExploration', (data) => {
      this.handleStartExploration(socket, data);
    });

    socket.on('tech:research', (data) => {
      this.handleResearchTech(socket, data);
    });

    socket.on('market:placeOrder', (data) => {
      this.handlePlaceOrder(socket, data);
    });

    socket.on('market:getOrders', (data) => {
      this.handleGetOrders(socket, data);
    });

    socket.on('market:getKLineData', (data) => {
      this.handleGetKLineData(socket, data);
    });

    socket.on('market:getPrices', () => {
      this.handleGetPrices(socket);
    });

    socket.on('alliance:create', (data) => {
      this.handleCreateAlliance(socket, data);
    });

    socket.on('alliance:join', (data) => {
      this.handleJoinAlliance(socket, data);
    });

    socket.on('alliance:leave', () => {
      this.handleLeaveAlliance(socket);
    });

    socket.on('alliance:upgradeStation', () => {
      this.handleUpgradeStation(socket);
    });

    socket.on('alliance:getAll', () => {
      this.handleGetAllAlliances(socket);
    });

    socket.on('leaderboard:getAll', () => {
      this.handleGetLeaderboards(socket);
    });

    socket.on('quest:getEscortQuests', () => {
      this.handleGetEscortQuests(socket);
    });

    socket.on('quest:joinEscort', (data) => {
      this.handleJoinEscortQuest(socket, data);
    });

    socket.on('quest:getInvasion', () => {
      this.handleGetInvasionQuest(socket);
    });

    socket.on('quest:joinInvasion', () => {
      this.handleJoinInvasionQuest(socket);
    });

    socket.on('quest:attackBoss', (data) => {
      this.handleAttackBoss(socket, data);
    });

    socket.on('trade:getOffers', () => {
      this.handleGetTradeOffers(socket);
    });

    socket.on('trade:createOffer', (data) => {
      this.handleCreateTradeOffer(socket, data);
    });

    socket.on('trade:acceptOffer', (data) => {
      this.handleAcceptTradeOffer(socket, data);
    });

    socket.on('report:generate', () => {
      this.handleGenerateReport(socket);
    });

    socket.on('disconnect', () => {
      this.handleDisconnect(socket);
    });
  }

  private getUserIdFromSocket(socket: Socket): string | null {
    const token = socket.handshake.auth.token || socket.handshake.query.token;
    if (!token) return null;
    
    const user = this.authService.validateToken(token as string);
    return user ? user.id : null;
  }

  private getPlayerForSocket(socket: Socket) {
    const userId = this.getUserIdFromSocket(socket);
    if (!userId) return null;
    return this.gameServer.getPlayerByUserId(userId);
  }

  private async handleLogin(socket: Socket, data: { username: string; password: string }) {
    const result = await this.authService.login(data);
    if (result.success && result.token && result.user) {
      const player = this.gameServer.getPlayerByUserId(result.user.id);
      socket.emit('auth:login:response', {
        success: true,
        token: result.token,
        user: result.user,
        player
      });
      this.onlineUsers.set(result.user.id, socket.id);
      console.log(`用户登录: ${result.user.username}`);
    } else {
      socket.emit('auth:login:response', { success: false, message: result.message });
    }
  }

  private async handleRegister(socket: Socket, data: { username: string; email: string; password: string }) {
    const result = await this.authService.register(data);
    if (result.success && result.token && result.user) {
      const player = this.gameServer.createPlayer(result.user.id, result.user.username);
      socket.emit('auth:register:response', {
        success: true,
        token: result.token,
        user: result.user,
        player
      });
      this.onlineUsers.set(result.user.id, socket.id);
      console.log(`新用户注册: ${result.user.username}`);
    } else {
      socket.emit('auth:register:response', { success: false, message: result.message });
    }
  }

  private handleLogout(socket: Socket) {
    const userId = this.getUserIdFromSocket(socket);
    if (userId) {
      this.onlineUsers.delete(userId);
    }
    socket.emit('auth:logout:response', { success: true });
  }

  private handleGetState(socket: Socket) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('game:state:response', { success: false, message: '未登录' });
      return;
    }

    const prices: Record<string, number> = {
      energy: this.gameServer.getMarketSystem().getCurrentPrice('energy'),
      metal: this.gameServer.getMarketSystem().getCurrentPrice('metal'),
      crystal: this.gameServer.getMarketSystem().getCurrentPrice('crystal')
    };

    socket.emit('game:state:response', {
      success: true,
      player,
      gameTime: this.gameServer.getGameTime(),
      marketPrices: prices
    });
  }

  private handlePlaceBuilding(socket: Socket, data: { colonyId: string; buildingType: BuildingType; x: number; y: number }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('colony:placeBuilding:response', { success: false, message: '未登录' });
      return;
    }

    const colony = player.colonies.find(c => c.id === data.colonyId);
    if (!colony) {
      socket.emit('colony:placeBuilding:response', { success: false, message: '殖民地不存在' });
      return;
    }

    const building = ColonySystem.placeBuilding(colony, data.buildingType, { x: data.x, y: data.y }, player);
    if (building) {
      this.gameServer.savePlayer(player);
      socket.emit('colony:placeBuilding:response', { success: true, building, colony });
    } else {
      socket.emit('colony:placeBuilding:response', { success: false, message: '无法放置建筑' });
    }
  }

  private handleGetAerialView(socket: Socket, data: { colonyId: string }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) return;

    const colony = player.colonies.find(c => c.id === data.colonyId);
    if (!colony) return;

    const view = ColonySystem.getColonyAerialView(colony);
    socket.emit('colony:aerialView:response', { colonyId: data.colonyId, view });
  }

  private handleCreateShip(socket: Socket, data: { type: ShipType; name: string }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('fleet:createShip:response', { success: false, message: '未登录' });
      return;
    }

    const ship = FleetSystem.createShip(data.type, data.name);
    socket.emit('fleet:createShip:response', { success: true, ship });
  }

  private handleCreateFleet(socket: Socket, data: { name: string }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('fleet:createFleet:response', { success: false, message: '未登录' });
      return;
    }

    const fleet = FleetSystem.createFleet(data.name);
    player.fleets.push(fleet);
    this.gameServer.savePlayer(player);
    socket.emit('fleet:createFleet:response', { success: true, fleet });
  }

  private handleAddShipToFleet(socket: Socket, data: { fleetId: string; shipId: string }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('fleet:addShip:response', { success: false, message: '未登录' });
      return;
    }

    const fleet = player.fleets.find(f => f.id === data.fleetId);
    const allShips = player.fleets.flatMap(f => f.ships);
    const ship = allShips.find(s => s.id === data.shipId);

    if (!fleet || !ship) {
      socket.emit('fleet:addShip:response', { success: false, message: '舰队或舰船不存在' });
      return;
    }

    const success = FleetSystem.addShipToFleet(fleet, ship);
    if (success) {
      this.gameServer.savePlayer(player);
      socket.emit('fleet:addShip:response', { success: true, fleet });
    } else {
      socket.emit('fleet:addShip:response', { success: false, message: '舰船状态不可用' });
    }
  }

  private handleStartExploration(socket: Socket, data: { fleetId: string; targetSystem: string }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('fleet:exploration:response', { success: false, message: '未登录' });
      return;
    }

    const fleet = player.fleets.find(f => f.id === data.fleetId);
    if (!fleet) {
      socket.emit('fleet:exploration:response', { success: false, message: '舰队不存在' });
      return;
    }

    const mission = FleetSystem.startExploration(fleet, data.targetSystem);
    this.gameServer.savePlayer(player);
    
    socket.emit('fleet:exploration:response', { success: true, mission, fleet });
    this.simulateExploration(player, fleet, mission, socket);
  }

  private async simulateExploration(player: any, fleet: any, mission: ExplorationMission, socket: Socket) {
    const totalDuration = mission.duration * 100;
    const steps = 10;
    
    for (let i = 0; i < steps; i++) {
      await new Promise(resolve => setTimeout(resolve, totalDuration / steps));
      
      const result = FleetSystem.updateExploration(fleet, mission, mission.duration / steps);
      
      socket.emit('fleet:exploration:update', {
        fleetId: fleet.id,
        progress: fleet.progress,
        events: result.events,
        ships: fleet.ships
      });

      this.gameServer.savePlayer(player);

      if (result.completed && mission.result) {
        FleetSystem.completeExploration(fleet, player, mission.result);
        this.gameServer.savePlayer(player);
        
        socket.emit('fleet:exploration:complete', {
          fleetId: fleet.id,
          result: mission.result,
          player
        });
        break;
      }
    }
  }

  private handleResearchTech(socket: Socket, data: { techType: TechType }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('tech:research:response', { success: false, message: '未登录' });
      return;
    }

    let allianceBonus = 0;
    if (player.allianceId) {
      allianceBonus = this.gameServer.getAllianceSystem().getResearchSpeedBonus(player.allianceId);
    }

    const success = TechSystem.researchTech(player, data.techType, allianceBonus);
    if (success) {
      this.gameServer.savePlayer(player);
      socket.emit('tech:research:response', { success: true, technologies: player.technologies, resources: player.resources });
    } else {
      socket.emit('tech:research:response', { success: false, message: '资源不足或已达最高等级' });
    }
  }

  private handlePlaceOrder(socket: Socket, data: { resourceType: ResourceType; amount: number; price: number; type: 'buy' | 'sell' }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('market:placeOrder:response', { success: false, message: '未登录' });
      return;
    }

    const result = this.gameServer.getMarketSystem().placeOrder(
      player.id,
      data.resourceType,
      data.amount,
      data.price,
      data.type,
      player
    );

    if (result.success) {
      this.gameServer.savePlayer(player);
      socket.emit('market:placeOrder:response', { success: true, order: result.order });
      this.broadcastMarketUpdate();
    } else {
      socket.emit('market:placeOrder:response', { success: false, message: result.message });
    }
  }

  private handleGetOrders(socket: Socket, data: { resourceType: ResourceType }) {
    const buyOrders = this.gameServer.getMarketSystem().getOrders(data.resourceType, 'buy');
    const sellOrders = this.gameServer.getMarketSystem().getOrders(data.resourceType, 'sell');
    socket.emit('market:orders:response', { buyOrders, sellOrders });
  }

  private handleGetKLineData(socket: Socket, data: { resourceType: ResourceType }) {
    const klineData = this.gameServer.getMarketSystem().getKLineData(data.resourceType, 100);
    socket.emit('market:kline:response', { resourceType: data.resourceType, data: klineData });
  }

  private handleGetPrices(socket: Socket) {
    const prices = {
      energy: this.gameServer.getMarketSystem().getCurrentPrice('energy'),
      metal: this.gameServer.getMarketSystem().getCurrentPrice('metal'),
      crystal: this.gameServer.getMarketSystem().getCurrentPrice('crystal')
    };
    socket.emit('market:prices:response', prices);
  }

  private handleCreateAlliance(socket: Socket, data: { name: string }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('alliance:create:response', { success: false, message: '未登录' });
      return;
    }

    const alliance = this.gameServer.getAllianceSystem().createAlliance(data.name, player);
    if (alliance) {
      this.gameServer.savePlayer(player);
      socket.emit('alliance:create:response', { success: true, alliance });
      this.gameServer.broadcastAnnouncement('info', `新联盟 ${alliance.name} 成立了！`);
    } else {
      socket.emit('alliance:create:response', { success: false, message: '创建失败，可能已加入联盟' });
    }
  }

  private handleJoinAlliance(socket: Socket, data: { allianceId: string }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('alliance:join:response', { success: false, message: '未登录' });
      return;
    }

    const success = this.gameServer.getAllianceSystem().joinAlliance(data.allianceId, player);
    if (success) {
      this.gameServer.savePlayer(player);
      socket.emit('alliance:join:response', { success: true, alliance: this.gameServer.getAllianceSystem().getAlliance(data.allianceId) });
    } else {
      socket.emit('alliance:join:response', { success: false, message: '加入失败' });
    }
  }

  private handleLeaveAlliance(socket: Socket) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('alliance:leave:response', { success: false, message: '未登录' });
      return;
    }

    const success = this.gameServer.getAllianceSystem().leaveAlliance(player);
    if (success) {
      this.gameServer.savePlayer(player);
      socket.emit('alliance:leave:response', { success: true });
    } else {
      socket.emit('alliance:leave:response', { success: false, message: '退出失败' });
    }
  }

  private handleUpgradeStation(socket: Socket) {
    const player = this.getPlayerForSocket(socket);
    if (!player || !player.allianceId) {
      socket.emit('alliance:upgrade:response', { success: false, message: '未登录或未加入联盟' });
      return;
    }

    const success = this.gameServer.getAllianceSystem().upgradeSpaceStation(player.allianceId);
    if (success) {
      socket.emit('alliance:upgrade:response', { 
        success: true, 
        alliance: this.gameServer.getAllianceSystem().getAlliance(player.allianceId) 
      });
    } else {
      socket.emit('alliance:upgrade:response', { success: false, message: '升级失败' });
    }
  }

  private handleGetAllAlliances(socket: Socket) {
    const alliances = this.gameServer.getAllianceSystem().getAllAlliances();
    socket.emit('alliance:all:response', { alliances });
  }

  private handleGetLeaderboards(socket: Socket) {
    const rawLeaderboards = this.gameServer.getLeaderboardSystem().getAllLeaderboards(10);
    const leaderboards = {
      power: rawLeaderboards.fleetPower,
      wealth: rawLeaderboards.tradeProfit,
      colony: rawLeaderboards.production,
      tech: rawLeaderboards.sectorControl
    };
    socket.emit('leaderboard:all:response', { leaderboards });
  }

  private handleGetEscortQuests(socket: Socket) {
    const quests = this.gameServer.getQuestSystem().getActiveEscortQuests();
    if (quests.length === 0) {
      this.gameServer.getQuestSystem().generateWeeklyEscortQuests();
    }
    socket.emit('quest:escort:response', { quests: this.gameServer.getQuestSystem().getActiveEscortQuests() });
  }

  private handleJoinEscortQuest(socket: Socket, data: { questId: string }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('quest:joinEscort:response', { success: false, message: '未登录' });
      return;
    }

    const success = this.gameServer.getQuestSystem().joinEscortQuest(data.questId, player.id);
    socket.emit('quest:joinEscort:response', { success });
  }

  private handleGetInvasionQuest(socket: Socket) {
    const invasion = this.gameServer.getQuestSystem().getInvasionQuest();
    if (!invasion) {
      this.gameServer.getQuestSystem().startInvasionQuest(
        '虫族入侵',
        '虫族大军正在入侵！所有玩家联合起来击退敌人！',
        24,
        this.gameServer.getAllPlayers().length
      );
    }
    socket.emit('quest:invasion:response', { quest: this.gameServer.getQuestSystem().getInvasionQuest() });
  }

  private handleJoinInvasionQuest(socket: Socket) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('quest:joinInvasion:response', { success: false, message: '未登录' });
      return;
    }

    const success = this.gameServer.getQuestSystem().joinInvasionQuest(player.id);
    socket.emit('quest:joinInvasion:response', { success });
  }

  private handleAttackBoss(socket: Socket, data: { fleetIds: string[] }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('quest:attackBoss:response', { success: false, message: '未登录' });
      return;
    }

    const fleets = player.fleets.filter(f => data.fleetIds.includes(f.id));
    const damage = this.gameServer.getQuestSystem().attackBoss(player.id, fleets, player.technologies.weapon);
    
    this.gameServer.savePlayer(player);
    socket.emit('quest:attackBoss:response', { 
      success: true, 
      damage,
      bossHealth: this.gameServer.getQuestSystem().getInvasionQuest()?.bossHealth,
      ranking: this.gameServer.getQuestSystem().getInvasionRanking()
    });
  }

  private handleGetTradeOffers(socket: Socket) {
    const offers = this.gameServer.getPlayerTradeSystem().getActiveOffers();
    socket.emit('trade:offers:response', { offers });
  }

  private handleCreateTradeOffer(socket: Socket, data: { type: 'immigrantSlot' | 'shipBlueprint'; itemName: string; price: number }) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('trade:createOffer:response', { success: false, message: '未登录' });
      return;
    }

    const offer = this.gameServer.getPlayerTradeSystem().createOffer(player, data.type, data.itemName, data.price);
    if (offer) {
      socket.emit('trade:createOffer:response', { success: true, offer });
    } else {
      socket.emit('trade:createOffer:response', { success: false, message: '创建失败' });
    }
  }

  private handleAcceptTradeOffer(socket: Socket, data: { offerId: string }) {
    const buyer = this.getPlayerForSocket(socket);
    if (!buyer) {
      socket.emit('trade:acceptOffer:response', { success: false, message: '未登录' });
      return;
    }

    const offer = this.gameServer.getPlayerTradeSystem().getActiveOffers().find(o => o.id === data.offerId);
    if (!offer) {
      socket.emit('trade:acceptOffer:response', { success: false, message: '交易不存在' });
      return;
    }

    const seller = this.gameServer.getPlayer(offer.sellerId);
    if (!seller) {
      socket.emit('trade:acceptOffer:response', { success: false, message: '卖家不存在' });
      return;
    }

    const result = this.gameServer.getPlayerTradeSystem().acceptOffer(data.offerId, buyer, seller);
    if (result.success) {
      this.gameServer.savePlayer(buyer);
      this.gameServer.savePlayer(seller);
      
      const announcement = this.gameServer.getPlayerTradeSystem().getTradeAnnouncement(offer, buyer.name, seller.name);
      this.gameServer.broadcastAnnouncement('event', announcement);

      if (result.triggeredEvent) {
        const turmoilAnnouncement = this.gameServer.getPlayerTradeSystem().getEconomicTurmoilAnnouncement();
        this.gameServer.broadcastAnnouncement('warning', turmoilAnnouncement);
      }

      socket.emit('trade:acceptOffer:response', { success: true, message: result.message });
    } else {
      socket.emit('trade:acceptOffer:response', { success: false, message: result.message });
    }
  }

  private async handleGenerateReport(socket: Socket) {
    const player = this.getPlayerForSocket(socket);
    if (!player) {
      socket.emit('report:generate:response', { success: false, message: '未登录' });
      return;
    }

    try {
      const outputDir = require('path').join(process.cwd(), 'reports');
      require('fs').mkdirSync(outputDir, { recursive: true });
      
      const reportPath = await this.gameServer.generatePlayerReport(player.id, outputDir);
      const fileName = require('path').basename(reportPath!);
      
      socket.emit('report:generate:response', { 
        success: true, 
        downloadUrl: `/api/reports/${fileName}` 
      });
    } catch (error) {
      console.error('PDF生成错误:', error);
      socket.emit('report:generate:response', { 
        success: false, 
        message: error instanceof Error ? error.message : '报告生成失败' 
      });
    }
  }

  private handleDisconnect(socket: Socket) {
    const userId = this.getUserIdFromSocket(socket);
    if (userId) {
      this.onlineUsers.delete(userId);
    }
    console.log(`客户端断开: ${socket.id}`);
  }

  private broadcastAnnouncement(announcement: Announcement): void {
    this.io.emit('announcement:new', announcement);
  }

  private sendPlayerUpdate(userId: string, player: any): void {
    const socketId = this.onlineUsers.get(userId);
    if (socketId) {
      this.io.to(socketId).emit('player:update', { player });
    }
  }

  private broadcastMarketUpdate(): void {
    const prices = {
      energy: this.gameServer.getMarketSystem().getCurrentPrice('energy'),
      metal: this.gameServer.getMarketSystem().getCurrentPrice('metal'),
      crystal: this.gameServer.getMarketSystem().getCurrentPrice('crystal')
    };
    this.io.emit('market:prices:update', prices);
  }

  broadcastGameTime(): void {
    this.io.emit('game:time:update', { gameTime: this.gameServer.getGameTime() });
  }
}
