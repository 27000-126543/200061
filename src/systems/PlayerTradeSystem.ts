import { PlayerTradeOffer, Player, ResourceType } from '../types';
import { TRADE_CONFIG } from '../constants/gameConfig';
import { generateId, randomFloat, clamp } from '../utils';
import { MarketSystem } from './MarketSystem';

export class PlayerTradeSystem {
  private offers: Map<string, PlayerTradeOffer> = new Map();
  private recentTransactions: Array<{
    type: 'immigrantSlot' | 'shipBlueprint';
    price: number;
    timestamp: Date;
  }> = [];
  private marketSystem: MarketSystem;
  private economicTurmoilActive: boolean = false;
  private economicTurmoilEndTime: Date = new Date();

  constructor(marketSystem: MarketSystem) {
    this.marketSystem = marketSystem;
  }

  createOffer(
    seller: Player,
    type: 'immigrantSlot' | 'shipBlueprint',
    itemName: string,
    price: number
  ): PlayerTradeOffer | null {
    if (type === 'immigrantSlot') {
      const totalImmigrantSlots = this.calculateImmigrantSlots(seller);
      const usedSlots = this.getUsedImmigrantSlots(seller);
      if (totalImmigrantSlots - usedSlots <= 0) {
        return null;
      }
    }

    const avgPrice = this.getAveragePrice(type);
    const suggestedRange = {
      min: avgPrice * (1 - TRADE_CONFIG.suggestedPriceRange),
      max: avgPrice * (1 + TRADE_CONFIG.suggestedPriceRange)
    };

    const offer: PlayerTradeOffer = {
      id: generateId(),
      sellerId: seller.id,
      type,
      itemName,
      price,
      suggestedPriceRange: suggestedRange,
      status: 'active',
      createdAt: new Date()
    };

    this.offers.set(offer.id, offer);
    return offer;
  }

  private calculateImmigrantSlots(player: Player): number {
    let totalSlots = 0;
    for (const colony of player.colonies) {
      totalSlots += Math.floor(colony.maxPopulation * 0.1);
    }
    return Math.max(totalSlots, 1);
  }

  private getUsedImmigrantSlots(player: Player): number {
    let used = 0;
    for (const offer of this.offers.values()) {
      if (offer.sellerId === player.id && offer.type === 'immigrantSlot' && offer.status === 'active') {
        used++;
      }
    }
    return used;
  }

  private getAveragePrice(type: 'immigrantSlot' | 'shipBlueprint'): number {
    const recent = this.recentTransactions.filter(
      t => t.type === type &&
           (Date.now() - t.timestamp.getTime()) < 7 * 24 * 60 * 60 * 1000
    );

    if (recent.length === 0) {
      return type === 'immigrantSlot' ? 1000 : 5000;
    }

    return recent.reduce((sum, t) => sum + t.price, 0) / recent.length;
  }

  getSuggestedPrice(type: 'immigrantSlot' | 'shipBlueprint'): {
    average: number;
    min: number;
    max: number;
  } {
    const average = this.getAveragePrice(type);
    return {
      average,
      min: average * (1 - TRADE_CONFIG.suggestedPriceRange),
      max: average * (1 + TRADE_CONFIG.suggestedPriceRange)
    };
  }

  acceptOffer(
    offerId: string,
    buyer: Player,
    seller: Player
  ): { success: boolean; message: string; triggeredEvent?: string } {
    const offer = this.offers.get(offerId);
    if (!offer || offer.status !== 'active') {
      return { success: false, message: '交易不存在或已结束' };
    }

    if (buyer.resources.energy < offer.price) {
      return { success: false, message: '能源不足' };
    }

    buyer.resources.energy -= offer.price;
    seller.resources.energy += offer.price * 0.95;

    offer.status = 'completed';

    this.recentTransactions.push({
      type: offer.type,
      price: offer.price,
      timestamp: new Date()
    });

    if (this.recentTransactions.length > 100) {
      this.recentTransactions.shift();
    }

    let triggeredEvent: string | undefined;
    if (Math.random() < TRADE_CONFIG.economicTurmoilProbability) {
      triggeredEvent = this.triggerEconomicTurmoil();
    }

    return {
      success: true,
      message: `成功购买 ${offer.itemName}！`,
      triggeredEvent
    };
  }

  private triggerEconomicTurmoil(): string {
    this.economicTurmoilActive = true;
    this.economicTurmoilEndTime = new Date(
      Date.now() + TRADE_CONFIG.economicTurmoilDurationHours * 60 * 60 * 1000
    );

    for (const resource of ['energy', 'metal', 'crystal'] as ResourceType[]) {
      const currentPrice = this.marketSystem.getCurrentPrice(resource);
      const change = currentPrice * TRADE_CONFIG.economicTurmoilPriceChange * (Math.random() > 0.5 ? 1 : -1);
    }

    return 'economicTurmoil';
  }

  cancelOffer(offerId: string, sellerId: string): boolean {
    const offer = this.offers.get(offerId);
    if (!offer || offer.sellerId !== sellerId || offer.status !== 'active') {
      return false;
    }

    offer.status = 'cancelled';
    return true;
  }

  getActiveOffers(type?: 'immigrantSlot' | 'shipBlueprint'): PlayerTradeOffer[] {
    let offers = Array.from(this.offers.values()).filter(o => o.status === 'active');
    if (type) {
      offers = offers.filter(o => o.type === type);
    }
    return offers.sort((a, b) => a.price - b.price);
  }

  getPlayerOffers(playerId: string): PlayerTradeOffer[] {
    return Array.from(this.offers.values())
      .filter(o => o.sellerId === playerId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  isEconomicTurmoilActive(): boolean {
    if (this.economicTurmoilActive && Date.now() > this.economicTurmoilEndTime.getTime()) {
      this.economicTurmoilActive = false;
    }
    return this.economicTurmoilActive;
  }

  getEconomicTurmoilInfo(): {
    active: boolean;
    endTime: Date;
    remainingHours: number;
  } | null {
    if (!this.isEconomicTurmoilActive()) {
      return null;
    }

    const remainingMs = this.economicTurmoilEndTime.getTime() - Date.now();
    return {
      active: true,
      endTime: this.economicTurmoilEndTime,
      remainingHours: Math.max(0, remainingMs / (1000 * 60 * 60))
    };
  }

  getTradeAnnouncement(offer: PlayerTradeOffer, buyerName: string, sellerName: string): string {
    const itemType = offer.type === 'immigrantSlot' ? '移民名额' : '舰队图纸';
    return `【交易公告】玩家 ${buyerName} 以 ${offer.price} 能源的价格从 ${sellerName} 购买了 ${itemType}: ${offer.itemName}！`;
  }

  getEconomicTurmoilAnnouncement(): string {
    return '【全服公告】重大经济动荡事件爆发！市场价格出现剧烈波动，请各位玩家注意风险！';
  }
}
