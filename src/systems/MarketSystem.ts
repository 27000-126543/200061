import { ResourceType, MarketOrder, TradeRecord, KLineData, Player } from '../types';
import { BASE_RESOURCE_PRICES, MARKET_CONFIG } from '../constants/gameConfig';
import { generateId, clamp, randomFloat } from '../utils';

export class MarketSystem {
  private orders: Map<ResourceType, MarketOrder[]> = new Map();
  private kLineData: Map<ResourceType, KLineData[]> = new Map();
  private currentPrices: Map<ResourceType, number> = new Map();
  private lastKLineTime: Map<ResourceType, Date> = new Map();
  private tradeHistory: TradeRecord[] = [];
  private announcements: string[] = [];

  constructor() {
    for (const resource of ['energy', 'metal', 'crystal'] as ResourceType[]) {
      this.orders.set(resource, []);
      this.kLineData.set(resource, []);
      this.currentPrices.set(resource, BASE_RESOURCE_PRICES[resource]);
      this.lastKLineTime.set(resource, new Date());
    }
  }

  getCurrentPrice(resourceType: ResourceType): number {
    return this.currentPrices.get(resourceType) || BASE_RESOURCE_PRICES[resourceType];
  }

  placeOrder(
    playerId: string,
    resourceType: ResourceType,
    amount: number,
    price: number,
    type: 'buy' | 'sell',
    player: Player
  ): { success: boolean; order?: MarketOrder; message?: string } {
    if (type === 'sell') {
      if (player.resources[resourceType] < amount) {
        return { success: false, message: '资源不足' };
      }
      player.resources[resourceType] -= amount;
    } else {
      const totalCost = amount * price;
      const energyCost = totalCost * 0.1;
      if (player.resources.energy < energyCost) {
        return { success: false, message: '能源不足以支付手续费' };
      }
      player.resources.energy -= energyCost;
    }

    const order: MarketOrder = {
      id: generateId(),
      playerId,
      resourceType,
      amount,
      price,
      type,
      timestamp: new Date()
    };

    const resourceOrders = this.orders.get(resourceType) || [];
    resourceOrders.push(order);
    this.orders.set(resourceType, resourceOrders);

    this.matchOrders(resourceType);

    return { success: true, order };
  }

  private matchOrders(resourceType: ResourceType): void {
    const orders = this.orders.get(resourceType) || [];
    
    const buyOrders = orders
      .filter(o => o.type === 'buy')
      .sort((a, b) => b.price - a.price);
    
    const sellOrders = orders
      .filter(o => o.type === 'sell')
      .sort((a, b) => a.price - b.price);

    for (const buyOrder of buyOrders) {
      for (const sellOrder of sellOrders) {
        if (buyOrder.price >= sellOrder.price && buyOrder.amount > 0 && sellOrder.amount > 0) {
          const tradeAmount = Math.min(buyOrder.amount, sellOrder.amount);
          const tradePrice = (buyOrder.price + sellOrder.price) / 2;

          this.executeTrade(
            buyOrder.playerId,
            sellOrder.playerId,
            resourceType,
            tradeAmount,
            tradePrice
          );

          buyOrder.amount -= tradeAmount;
          sellOrder.amount -= tradeAmount;

          this.updatePrice(resourceType, tradePrice);
        }
      }
    }

    const remainingOrders = orders.filter(o => o.amount > 0);
    this.orders.set(resourceType, remainingOrders);
  }

  private executeTrade(
    buyerId: string,
    sellerId: string,
    resourceType: ResourceType,
    amount: number,
    price: number
  ): void {
    const tradeRecord: TradeRecord = {
      id: generateId(),
      buyerId,
      sellerId,
      resourceType,
      amount,
      price,
      timestamp: new Date()
    };

    this.tradeHistory.push(tradeRecord);
    this.updateKLineData(resourceType, price, amount);
  }

  private updatePrice(resourceType: ResourceType, tradePrice: number): void {
    const oldPrice = this.getCurrentPrice(resourceType);
    const newPrice = clamp(
      tradePrice,
      oldPrice * (1 - MARKET_CONFIG.priceFluctuationRange),
      oldPrice * (1 + MARKET_CONFIG.priceFluctuationRange)
    );

    this.currentPrices.set(resourceType, newPrice);

    const priceChange = (newPrice - oldPrice) / oldPrice;
    if (Math.abs(priceChange) >= MARKET_CONFIG.announcementThreshold) {
      const resourceNames: Record<ResourceType, string> = {
        energy: '能源',
        metal: '金属',
        crystal: '晶体'
      };
      const direction = priceChange > 0 ? '上涨' : '下跌';
      this.announcements.push(
        `【市场公告】${resourceNames[resourceType]}价格大幅${direction} ${(Math.abs(priceChange) * 100).toFixed(1)}%！`
      );
    }
  }

  private updateKLineData(resourceType: ResourceType, price: number, volume: number): void {
    const now = new Date();
    const lastTime = this.lastKLineTime.get(resourceType) || new Date();
    const kLines = this.kLineData.get(resourceType) || [];

    const timeDiff = (now.getTime() - lastTime.getTime()) / (1000 * 60);
    
    if (timeDiff >= MARKET_CONFIG.kLineIntervalMinutes || kLines.length === 0) {
      const newKLine: KLineData = {
        timestamp: now,
        open: price,
        high: price,
        low: price,
        close: price,
        volume
      };
      kLines.push(newKLine);
      this.lastKLineTime.set(resourceType, now);
    } else {
      const lastKLine = kLines[kLines.length - 1];
      lastKLine.high = Math.max(lastKLine.high, price);
      lastKLine.low = Math.min(lastKLine.low, price);
      lastKLine.close = price;
      lastKLine.volume += volume;
    }

    if (kLines.length > 1000) {
      kLines.splice(0, kLines.length - 1000);
    }

    this.kLineData.set(resourceType, kLines);
  }

  cancelOrder(orderId: string, playerId: string): boolean {
    for (const [resourceType, orders] of this.orders.entries()) {
      const index = orders.findIndex(o => o.id === orderId && o.playerId === playerId);
      if (index !== -1) {
        orders.splice(index, 1);
        this.orders.set(resourceType, orders);
        return true;
      }
    }
    return false;
  }

  getOrders(resourceType: ResourceType, type?: 'buy' | 'sell'): MarketOrder[] {
    const orders = this.orders.get(resourceType) || [];
    if (type) {
      return orders.filter(o => o.type === type);
    }
    return orders;
  }

  getKLineData(resourceType: ResourceType, limit?: number): KLineData[] {
    const data = this.kLineData.get(resourceType) || [];
    if (limit) {
      return data.slice(-limit);
    }
    return data;
  }

  getTradeHistory(playerId?: string, limit?: number): TradeRecord[] {
    let history = this.tradeHistory;
    if (playerId) {
      history = history.filter(
        t => t.buyerId === playerId || t.sellerId === playerId
      );
    }
    if (limit) {
      return history.slice(-limit);
    }
    return history;
  }

  getAnnouncements(): string[] {
    return [...this.announcements];
  }

  clearAnnouncements(): void {
    this.announcements = [];
  }

  simulateMarketActivity(): void {
    for (const resourceType of ['energy', 'metal', 'crystal'] as ResourceType[]) {
      if (Math.random() < 0.3) {
        const currentPrice = this.getCurrentPrice(resourceType);
        const newPrice = currentPrice * randomFloat(0.95, 1.05);
        this.updatePrice(resourceType, newPrice);
        
        const kLines = this.kLineData.get(resourceType) || [];
        if (kLines.length > 0) {
          const lastKLine = kLines[kLines.length - 1];
          lastKLine.high = Math.max(lastKLine.high, newPrice);
          lastKLine.low = Math.min(lastKLine.low, newPrice);
          lastKLine.close = newPrice;
          lastKLine.volume += randomFloat(100, 1000);
        }
      }
    }
  }

  getMarketSummary(): string {
    let summary = '=== 星际市场行情 ===\n';
    for (const resourceType of ['energy', 'metal', 'crystal'] as ResourceType[]) {
      const price = this.getCurrentPrice(resourceType);
      const resourceNames: Record<ResourceType, string> = {
        energy: '能源',
        metal: '金属',
        crystal: '晶体'
      };
      summary += `${resourceNames[resourceType]}: ${price.toFixed(2)} 信用点\n`;
    }
    return summary;
  }
}
