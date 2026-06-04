import { Player, LeaderboardEntry, Colony, Alliance, ResourceType, KLineData } from '../types';
import { ColonySystem } from './ColonySystem';
import { FleetSystem } from './FleetSystem';
import { AllianceSystem } from './AllianceSystem';
import { MarketSystem } from './MarketSystem';
import { formatNumber } from '../utils';

export class LeaderboardSystem {
  private playerMap: Map<string, Player> = new Map();
  private allianceSystem: AllianceSystem;
  private marketSystem: MarketSystem;

  constructor(allianceSystem: AllianceSystem, marketSystem: MarketSystem) {
    this.allianceSystem = allianceSystem;
    this.marketSystem = marketSystem;
  }

  addPlayer(player: Player): void {
    this.playerMap.set(player.id, player);
  }

  getProductionLeaderboard(limit: number = 10): LeaderboardEntry[] {
    const entries: LeaderboardEntry[] = [];

    for (const player of this.playerMap.values()) {
      const totalProduction = this.calculateTotalProduction(player);
      const alliance = player.allianceId
        ? this.allianceSystem.getAlliance(player.allianceId)
        : undefined;

      entries.push({
        rank: 0,
        playerId: player.id,
        playerName: player.name,
        value: totalProduction,
        allianceName: alliance?.name
      });
    }

    entries.sort((a, b) => b.value - a.value);
    entries.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return entries.slice(0, limit);
  }

  private calculateTotalProduction(player: Player): number {
    let total = 0;
    for (const colony of player.colonies) {
      const production = ColonySystem.calculateProduction(colony, player.technologies);
      total += production.energy + production.metal * 2.5 + production.crystal * 5;
    }
    return total;
  }

  getFleetPowerLeaderboard(limit: number = 10): LeaderboardEntry[] {
    const entries: LeaderboardEntry[] = [];

    for (const player of this.playerMap.values()) {
      const totalPower = player.fleets.reduce(
        (sum, fleet) => sum + FleetSystem.calculateFleetPower(fleet),
        0
      );
      const alliance = player.allianceId
        ? this.allianceSystem.getAlliance(player.allianceId)
        : undefined;

      entries.push({
        rank: 0,
        playerId: player.id,
        playerName: player.name,
        value: totalPower,
        allianceName: alliance?.name
      });
    }

    entries.sort((a, b) => b.value - a.value);
    entries.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return entries.slice(0, limit);
  }

  getSectorControlLeaderboard(limit: number = 10): LeaderboardEntry[] {
    const entries: LeaderboardEntry[] = [];
    const alliances = this.allianceSystem.getAllAlliances();

    for (const alliance of alliances) {
      const sectorCount = this.allianceSystem.getControlledSectorsCount(alliance.id);
      const leader = this.playerMap.get(alliance.leaderId);

      entries.push({
        rank: 0,
        playerId: alliance.id,
        playerName: alliance.name,
        value: sectorCount,
        allianceName: leader?.name
      });
    }

    entries.sort((a, b) => b.value - a.value);
    entries.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return entries.slice(0, limit);
  }

  getTradeProfitLeaderboard(limit: number = 10): LeaderboardEntry[] {
    const entries: LeaderboardEntry[] = [];

    for (const player of this.playerMap.values()) {
      const profit = this.calculateTradeProfit(player);
      const alliance = player.allianceId
        ? this.allianceSystem.getAlliance(player.allianceId)
        : undefined;

      entries.push({
        rank: 0,
        playerId: player.id,
        playerName: player.name,
        value: profit,
        allianceName: alliance?.name
      });
    }

    entries.sort((a, b) => b.value - a.value);
    entries.forEach((entry, index) => {
      entry.rank = index + 1;
    });

    return entries.slice(0, limit);
  }

  private calculateTradeProfit(player: Player): number {
    const tradeHistory = this.marketSystem.getTradeHistory(player.id);
    let profit = 0;

    for (const trade of tradeHistory) {
      const isSeller = trade.sellerId === player.id;
      const tradeValue = trade.amount * trade.price;
      profit += isSeller ? tradeValue : -tradeValue;
    }

    return profit;
  }

  getAllLeaderboards(limit: number = 10): {
    production: LeaderboardEntry[];
    fleetPower: LeaderboardEntry[];
    sectorControl: LeaderboardEntry[];
    tradeProfit: LeaderboardEntry[];
  } {
    return {
      production: this.getProductionLeaderboard(limit),
      fleetPower: this.getFleetPowerLeaderboard(limit),
      sectorControl: this.getSectorControlLeaderboard(limit),
      tradeProfit: this.getTradeProfitLeaderboard(limit)
    };
  }

  getPlayerRank(playerId: string): {
    productionRank: number;
    fleetPowerRank: number;
    tradeProfitRank: number;
    totalPlayers: number;
  } {
    const productionBoard = this.getProductionLeaderboard(1000);
    const fleetPowerBoard = this.getFleetPowerLeaderboard(1000);
    const tradeProfitBoard = this.getTradeProfitLeaderboard(1000);

    return {
      productionRank: productionBoard.findIndex(e => e.playerId === playerId) + 1 || -1,
      fleetPowerRank: fleetPowerBoard.findIndex(e => e.playerId === playerId) + 1 || -1,
      tradeProfitRank: tradeProfitBoard.findIndex(e => e.playerId === playerId) + 1 || -1,
      totalPlayers: this.playerMap.size
    };
  }

  formatLeaderboard(title: string, entries: LeaderboardEntry[], valueLabel: string): string {
    let output = `=== ${title} ===\n`;
    output += `排名\t玩家\t${valueLabel}\t联盟\n`;
    output += '----------------------------------------\n';

    for (const entry of entries) {
      output += `${entry.rank}\t${entry.playerName}\t${formatNumber(entry.value)}\t${entry.allianceName || '-'}\n`;
    }

    return output;
  }
}
