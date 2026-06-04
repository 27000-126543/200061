import { GameServer } from './GameServer';
import { ColonySystem } from './systems/ColonySystem';
import { FleetSystem } from './systems/FleetSystem';
import { TechSystem } from './systems/TechSystem';
import { BuildingType, ShipType } from './types';
import * as fs from 'fs';
import * as path from 'path';

async function demo() {
  console.log('========================================');
  console.log('  大型多人在线太空殖民与星际贸易系统');
  console.log('========================================\n');

  const game = new GameServer();

  console.log('--- 创建玩家 ---');
  const player1 = game.createPlayer('太空开拓者');
  const player2 = game.createPlayer('星际商人');
  const player3 = game.createPlayer('舰队司令');

  console.log(`已创建玩家: ${player1.name}, ${player2.name}, ${player3.name}\n`);

  console.log('--- 建设殖民地 ---');
  const colony1 = player1.colonies[0];

  const building1 = ColonySystem.placeBuilding(colony1, 'powerStation', { x: 5, y: 5 }, player1);
  console.log(`放置建筑: ${building1 ? '能源站' : '失败'}`);

  const building2 = ColonySystem.placeBuilding(colony1, 'mine', { x: 8, y: 5 }, player1);
  console.log(`放置建筑: ${building2 ? '矿场' : '失败'}`);

  const building3 = ColonySystem.placeBuilding(colony1, 'factory', { x: 5, y: 8 }, player1);
  console.log(`放置建筑: ${building3 ? '工厂' : '失败'}`);

  const building4 = ColonySystem.placeBuilding(colony1, 'residential', { x: 10, y: 10 }, player1);
  console.log(`放置建筑: ${building4 ? '居住区' : '失败'}\n`);

  console.log('--- 建造舰队 ---');
  const ship1 = FleetSystem.createShip('scout', '探索者一号');
  const ship2 = FleetSystem.createShip('battleship', '战列舰阿尔法');
  const ship3 = FleetSystem.createShip('cargo', '运输船贝塔');

  FleetSystem.addShipToFleet(player1.fleets[0], ship1);
  FleetSystem.addShipToFleet(player1.fleets[0], ship2);
  FleetSystem.addShipToFleet(player1.fleets[0], ship3);

  console.log(`舰队战力: ${player1.fleets[0].totalPower.toFixed(0)}\n`);

  console.log('--- 科技研发 ---');
  for (let i = 0; i < 3; i++) {
    TechSystem.researchTech(player1, 'energy');
    TechSystem.researchTech(player1, 'weapon');
  }
  console.log(TechSystem.getTechSummary(player1));
  console.log('');

  console.log('--- 游戏时间推进 100 小时 ---');
  game.tick(100);
  console.log(game.getPlayerStatus(player1.id));
  console.log('');

  console.log('--- 星际市场 ---');
  console.log(game.getMarketSystem().getMarketSummary());
  console.log('');

  console.log('--- 创建联盟 ---');
  const alliance = game.getAllianceSystem().createAlliance('星际联盟', player1);
  if (alliance) {
    console.log(`创建联盟: ${alliance.name}`);
    game.getAllianceSystem().joinAlliance(alliance.id, player2);
    console.log(`${player2.name} 加入联盟`);
    game.getAllianceSystem().upgradeSpaceStation(alliance.id);
    console.log(`空间站升级到 ${alliance.spaceStation.level} 级`);
    console.log(`贸易税减免: ${(alliance.spaceStation.tradeTaxReduction * 100).toFixed(0)}%`);
    console.log(`科研速度加成: +${(alliance.spaceStation.researchSpeedBonus * 100).toFixed(0)}%\n`);
  }

  console.log('--- 市场交易 ---');
  game.getMarketSystem().placeOrder(
    player1.id,
    'metal',
    100,
    2.5,
    'sell',
    player1
  );
  console.log(`${player1.name} 挂单出售 100 金属`);

  game.getMarketSystem().placeOrder(
    player2.id,
    'metal',
    100,
    2.6,
    'buy',
    player2
  );
  console.log(`${player2.name} 挂单购买 100 金属\n`);

  console.log('--- 生成护送任务 ---');
  const escortQuests = game.getQuestSystem().generateWeeklyEscortQuests();
  console.log(`生成 ${escortQuests.length} 个护送任务`);
  for (const quest of escortQuests) {
    console.log(`  - ${quest.name}: 前往 ${quest.destination}, 危险等级 ${quest.dangerLevel}`);
  }
  console.log('');

  console.log('--- 全服排行榜 ---');
  const leaderboards = game.getLeaderboardSystem().getAllLeaderboards(5);
  console.log(game.getLeaderboardSystem().formatLeaderboard(
    '生产效率榜', leaderboards.production, '产出'
  ));
  console.log('');
  console.log(game.getLeaderboardSystem().formatLeaderboard(
    '舰队战力榜', leaderboards.fleetPower, '战力'
  ));
  console.log('');

  console.log('--- 玩家交易 ---');
  const suggestedPrice = game.getPlayerTradeSystem().getSuggestedPrice('immigrantSlot');
  console.log(`移民名额建议价格: ${suggestedPrice.min.toFixed(0)} - ${suggestedPrice.max.toFixed(0)} (均价: ${suggestedPrice.average.toFixed(0)})`);

  const offer = game.getPlayerTradeSystem().createOffer(
    player1,
    'immigrantSlot',
    '高级移民名额 x10',
    1200
  );
  if (offer) {
    console.log(`${player1.name} 上架: ${offer.itemName}, 价格: ${offer.price}`);
    
    const result = game.getPlayerTradeSystem().acceptOffer(offer.id, player2, player1);
    if (result.success) {
      console.log(`${player2.name} 购买成功!`);
      if (result.triggeredEvent) {
        console.log('触发经济动荡事件!');
      }
    }
  }
  console.log('');

  console.log('--- 殖民地鸟瞰图 ---');
  const aerialView = ColonySystem.getColonyAerialView(colony1);
  for (const row of aerialView) {
    console.log(row.join(''));
  }
  console.log('');

  console.log('--- 生成PDF报告 ---');
  const outputDir = path.join(process.cwd(), 'reports');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  try {
    const reportPath = await game.generatePlayerReport(player1.id, outputDir);
    console.log(`PDF报告已生成: ${reportPath}`);
  } catch (error) {
    console.log(`PDF报告生成需要安装依赖，请运行: npm install`);
  }

  console.log('\n========================================');
  console.log('  演示结束！感谢使用太空殖民与星际贸易系统');
  console.log('========================================');
}

demo().catch(console.error);
