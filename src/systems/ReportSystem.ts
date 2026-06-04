import PDFDocument from 'pdfkit';
import { Player, Colony, Fleet, KLineData, ResourceType, LeaderboardEntry } from '../types';
import { ColonySystem } from './ColonySystem';
import { FleetSystem } from './FleetSystem';
import { TechSystem } from './TechSystem';
import { SHIP_CONFIG, BUILDING_CONFIG } from '../constants/gameConfig';
import { formatNumber, formatDate } from '../utils';
import * as fs from 'fs';
import * as path from 'path';

export class ReportSystem {
  static generatePlayerReport(
    player: Player,
    priceTrends: Record<ResourceType, KLineData[]>,
    rankings: {
      production: LeaderboardEntry[];
      fleetPower: LeaderboardEntry[];
      sectorControl: LeaderboardEntry[];
      tradeProfit: LeaderboardEntry[];
    },
    outputPath: string
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument();
      const stream = fs.createWriteStream(outputPath);
      
      doc.pipe(stream);

      this.addTitle(doc, player);
      this.addPlayerSummary(doc, player);
      
      doc.addPage();
      this.addColonySection(doc, player);
      
      doc.addPage();
      this.addFleetSection(doc, player);
      
      doc.addPage();
      this.addTechSection(doc, player);
      
      doc.addPage();
      this.addMarketSection(doc, priceTrends);
      
      doc.addPage();
      this.addLeaderboardSection(doc, rankings);

      doc.end();

      stream.on('finish', () => resolve(outputPath));
      stream.on('error', reject);
    });
  }

  private static addTitle(doc: PDFKit.PDFDocument, player: Player): void {
    doc.fontSize(24).text('太空殖民与星际贸易', { align: 'center' });
    doc.moveDown();
    doc.fontSize(18).text(`玩家报告: ${player.name}`, { align: 'center' });
    doc.fontSize(12).text(`生成时间: ${formatDate(new Date())}`, { align: 'center' });
    doc.moveDown(2);
    doc.moveTo(50, 180).lineTo(550, 180).stroke();
  }

  private static addPlayerSummary(doc: PDFKit.PDFDocument, player: Player): void {
    doc.fontSize(16).text('玩家概览', { underline: true });
    doc.moveDown();
    
    doc.fontSize(12);
    doc.text(`殖民地数量: ${player.colonies.length}`);
    doc.text(`舰队数量: ${player.fleets.length}`);
    doc.text(`舰船总数: ${player.fleets.reduce((sum, f) => sum + f.ships.length, 0)}`);
    doc.moveDown();
    
    doc.text('资源储备:');
    doc.text(`  能源: ${formatNumber(player.resources.energy)}`);
    doc.text(`  金属: ${formatNumber(player.resources.metal)}`);
    doc.text(`  晶体: ${formatNumber(player.resources.crystal)}`);
    doc.moveDown();

    if (player.allianceId) {
      doc.text(`联盟成员: 是`);
    } else {
      doc.text(`联盟成员: 否`);
    }
  }

  private static addColonySection(doc: PDFKit.PDFDocument, player: Player): void {
    doc.fontSize(16).text('殖民地详情', { underline: true });
    doc.moveDown();

    for (let i = 0; i < Math.min(player.colonies.length, 2); i++) {
      const colony = player.colonies[i];
      this.addSingleColonyInfo(doc, colony, player, i + 1);
      if (i < Math.min(player.colonies.length, 2) - 1) {
        doc.moveDown();
      }
    }

    if (player.colonies.length > 0) {
      doc.moveDown();
      doc.fontSize(12).text('殖民地鸟瞰图 (首个殖民地):');
      doc.moveDown();
      this.addColonyAerialView(doc, player.colonies[0]);
    }
  }

  private static addSingleColonyInfo(
    doc: PDFKit.PDFDocument,
    colony: Colony,
    player: Player,
    index: number
  ): void {
    doc.fontSize(14).text(`殖民地 ${index}: ${colony.name}`);
    doc.fontSize(12);
    doc.text(`  位置: (${colony.position.x}, ${colony.position.y})`);
    doc.text(`  人口: ${colony.population}/${colony.maxPopulation}`);
    doc.text(`  综合效率: ${(colony.overallEfficiency * 100).toFixed(1)}%`);
    doc.text(`  建筑数量: ${colony.buildings.length}`);

    const production = ColonySystem.calculateProduction(colony, player.technologies);
    doc.text(`  每小时产出:`);
    doc.text(`    能源: ${formatNumber(production.energy)}`);
    doc.text(`    金属: ${formatNumber(production.metal)}`);
    doc.text(`    晶体: ${formatNumber(production.crystal)}`);

    doc.moveDown();
    doc.text('  建筑列表:');
    for (const building of colony.buildings.slice(0, 5)) {
      const config = BUILDING_CONFIG[building.type];
      doc.text(`    ${config.name} Lv.${building.level} - 效率: ${(building.efficiency * 100).toFixed(1)}%`);
    }
    if (colony.buildings.length > 5) {
      doc.text(`    ... 还有 ${colony.buildings.length - 5} 座建筑`);
    }
  }

  private static addColonyAerialView(doc: PDFKit.PDFDocument, colony: Colony): void {
    const grid = ColonySystem.getColonyAerialView(colony);
    const cellSize = 10;
    const startX = 100;
    const startY = doc.y;

    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[y].length; x++) {
        const cell = grid[y][x];
        const px = startX + x * cellSize;
        const py = startY + y * cellSize;

        if (cell === 'M') {
          doc.fillColor('#CD7F32').rect(px, py, cellSize, cellSize).fill();
        } else if (cell === 'C') {
          doc.fillColor('#00CED1').rect(px, py, cellSize, cellSize).fill();
        } else if (cell === 'E') {
          doc.fillColor('#FFD700').rect(px, py, cellSize, cellSize).fill();
        } else if (cell === '⚡') {
          doc.fillColor('#FFA500').rect(px, py, cellSize, cellSize).fill();
        } else if (cell === '⛏') {
          doc.fillColor('#8B4513').rect(px, py, cellSize, cellSize).fill();
        } else if (cell === '🏭') {
          doc.fillColor('#708090').rect(px, py, cellSize, cellSize).fill();
        } else if (cell === '🏠') {
          doc.fillColor('#DEB887').rect(px, py, cellSize, cellSize).fill();
        } else {
          doc.fillColor('#F5F5F5').rect(px, py, cellSize, cellSize).fill();
        }
      }
    }

    doc.fillColor('black');
    doc.moveDown(grid.length * cellSize / 12 + 1);
  }

  private static addFleetSection(doc: PDFKit.PDFDocument, player: Player): void {
    doc.fontSize(16).text('舰队编制', { underline: true });
    doc.moveDown();

    for (let i = 0; i < Math.min(player.fleets.length, 3); i++) {
      const fleet = player.fleets[i];
      doc.fontSize(14).text(`舰队 ${i + 1}: ${fleet.name}`);
      doc.fontSize(12);
      doc.text(`  总战力: ${formatNumber(fleet.totalPower)}`);
      doc.text(`  舰船数量: ${fleet.ships.length}`);
      
      const shipCounts: Record<string, number> = {};
      for (const ship of fleet.ships) {
        shipCounts[ship.type] = (shipCounts[ship.type] || 0) + 1;
      }
      
      doc.text('  舰船构成:');
      for (const [type, count] of Object.entries(shipCounts)) {
        doc.text(`    ${SHIP_CONFIG[type as keyof typeof SHIP_CONFIG]?.name || type}: ${count} 艘`);
      }
      doc.moveDown();
    }

    if (player.fleets.length > 3) {
      doc.text(`... 还有 ${player.fleets.length - 3} 支舰队`);
    }
  }

  private static addTechSection(doc: PDFKit.PDFDocument, player: Player): void {
    doc.fontSize(16).text('科技树', { underline: true });
    doc.moveDown();

    const bonuses = TechSystem.calculateAllTechBonuses(player);

    doc.fontSize(12);
    doc.text(`能源科技: ${player.technologies.energy} 级 - 产出加成: +${((bonuses.energyBonus - 1) * 100).toFixed(0)}%`);
    doc.text(`武器科技: ${player.technologies.weapon} 级 - 战力加成: +${((bonuses.weaponBonus - 1) * 100).toFixed(0)}%`);
    doc.text(`殖民科技: ${player.technologies.colonization} 级 - 效率加成: +${((bonuses.colonizationBonus - 1) * 100).toFixed(0)}%`);
    doc.text(`贸易科技: ${player.technologies.trade} 级 - 税率减少: ${((1 - bonuses.tradeBonus) * 100).toFixed(0)}%`);
  }

  private static addMarketSection(
    doc: PDFKit.PDFDocument,
    priceTrends: Record<ResourceType, KLineData[]>
  ): void {
    doc.fontSize(16).text('市场价格走势', { underline: true });
    doc.moveDown();

    const resourceNames: Record<ResourceType, string> = {
      energy: '能源',
      metal: '金属',
      crystal: '晶体'
    };

    for (const [resource, data] of Object.entries(priceTrends)) {
      if (data.length === 0) continue;

      doc.fontSize(14).text(`${resourceNames[resource as ResourceType]} 价格走势`);
      doc.fontSize(12);
      
      const latest = data[data.length - 1];
      const first = data[0];
      const change = ((latest.close - first.close) / first.close * 100);

      doc.text(`  最新价格: ${formatNumber(latest.close)}`);
      doc.text(`  周期涨跌: ${change >= 0 ? '+' : ''}${change.toFixed(2)}%`);
      doc.text(`  最高价: ${formatNumber(latest.high)}`);
      doc.text(`  最低价: ${formatNumber(latest.low)}`);
      doc.moveDown();

      this.addSimpleChart(doc, data.slice(-20));
      doc.moveDown();
    }
  }

  private static addSimpleChart(doc: PDFKit.PDFDocument, data: KLineData[]): void {
    if (data.length === 0) return;

    const width = 400;
    const height = 100;
    const startX = 100;
    const startY = doc.y;

    const prices = data.map(d => d.close);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const priceRange = maxPrice - minPrice || 1;

    doc.moveTo(startX, startY)
       .lineTo(startX, startY + height)
       .lineTo(startX + width, startY + height)
       .stroke();

    doc.strokeColor('#3B82F6');
    doc.lineWidth(2);

    for (let i = 0; i < data.length; i++) {
      const x = startX + (i / (data.length - 1)) * width;
      const y = startY + height - ((data[i].close - minPrice) / priceRange) * height;

      if (i === 0) {
        doc.moveTo(x, y);
      } else {
        doc.lineTo(x, y);
      }
    }
    doc.stroke();

    doc.lineWidth(1);
    doc.strokeColor('black');
    doc.fillColor('black');

    doc.moveDown(height / 12 + 1);
  }

  private static addLeaderboardSection(
    doc: PDFKit.PDFDocument,
    rankings: {
      production: LeaderboardEntry[];
      fleetPower: LeaderboardEntry[];
      sectorControl: LeaderboardEntry[];
      tradeProfit: LeaderboardEntry[];
    }
  ): void {
    doc.fontSize(16).text('全服排行榜', { underline: true });
    doc.moveDown();

    this.addLeaderboardTable(doc, '生产效率榜', rankings.production.slice(0, 5), '产出');
    doc.moveDown();
    
    this.addLeaderboardTable(doc, '舰队战力榜', rankings.fleetPower.slice(0, 5), '战力');
    doc.moveDown();
    
    this.addLeaderboardTable(doc, '星域控制榜', rankings.sectorControl.slice(0, 5), '星域数');
    doc.moveDown();
    
    this.addLeaderboardTable(doc, '贸易利润榜', rankings.tradeProfit.slice(0, 5), '利润');
  }

  private static addLeaderboardTable(
    doc: PDFKit.PDFDocument,
    title: string,
    entries: LeaderboardEntry[],
    valueLabel: string
  ): void {
    doc.fontSize(14).text(title);
    doc.fontSize(10);
    doc.text(`排名\t玩家\t${valueLabel}\t联盟`);
    
    for (const entry of entries) {
      doc.text(`${entry.rank}\t${entry.playerName}\t${formatNumber(entry.value)}\t${entry.allianceName || '-'}`);
    }
  }
}
