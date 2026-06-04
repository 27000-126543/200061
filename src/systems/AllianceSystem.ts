import { Alliance, AllianceMember, Player, AllianceWar, BattleLog, Fleet } from '../types';
import { ALLIANCE_CONFIG } from '../constants/gameConfig';
import { generateId, randomFloat } from '../utils';
import { FleetSystem } from './FleetSystem';

export class AllianceSystem {
  private alliances: Map<string, Alliance> = new Map();
  private wars: Map<string, AllianceWar> = new Map();

  createAlliance(name: string, leader: Player): Alliance | null {
    if (leader.allianceId) {
      return null;
    }

    const alliance: Alliance = {
      id: generateId(),
      name,
      leaderId: leader.id,
      members: [{
        playerId: leader.id,
        role: 'leader',
        joinDate: new Date()
      }],
      spaceStation: {
        level: 1,
        tradeTaxReduction: ALLIANCE_CONFIG.baseTradeTaxReductionPerLevel,
        researchSpeedBonus: ALLIANCE_CONFIG.baseResearchBonusPerLevel
      },
      controlledSectors: [],
      wars: []
    };

    this.alliances.set(alliance.id, alliance);
    leader.allianceId = alliance.id;

    return alliance;
  }

  joinAlliance(allianceId: string, player: Player): boolean {
    const alliance = this.alliances.get(allianceId);
    if (!alliance || player.allianceId) {
      return false;
    }

    if (alliance.members.length >= ALLIANCE_CONFIG.maxMembers) {
      return false;
    }

    alliance.members.push({
      playerId: player.id,
      role: 'member',
      joinDate: new Date()
    });

    player.allianceId = allianceId;
    return true;
  }

  leaveAlliance(player: Player): boolean {
    if (!player.allianceId) {
      return false;
    }

    const alliance = this.alliances.get(player.allianceId);
    if (!alliance) {
      player.allianceId = undefined;
      return true;
    }

    const memberIndex = alliance.members.findIndex(m => m.playerId === player.id);
    if (memberIndex === -1) {
      player.allianceId = undefined;
      return true;
    }

    const member = alliance.members[memberIndex];
    if (member.role === 'leader') {
      const nextLeader = alliance.members.find(m => m.playerId !== player.id);
      if (nextLeader) {
        nextLeader.role = 'leader';
        alliance.leaderId = nextLeader.playerId;
      } else {
        this.alliances.delete(alliance.id);
        player.allianceId = undefined;
        return true;
      }
    }

    alliance.members.splice(memberIndex, 1);
    player.allianceId = undefined;
    return true;
  }

  upgradeSpaceStation(allianceId: string): boolean {
    const alliance = this.alliances.get(allianceId);
    if (!alliance) return false;

    if (alliance.spaceStation.level >= ALLIANCE_CONFIG.spaceStationMaxLevel) {
      return false;
    }

    alliance.spaceStation.level++;
    alliance.spaceStation.tradeTaxReduction =
      ALLIANCE_CONFIG.baseTradeTaxReductionPerLevel * alliance.spaceStation.level;
    alliance.spaceStation.researchSpeedBonus =
      ALLIANCE_CONFIG.baseResearchBonusPerLevel * alliance.spaceStation.level;

    return true;
  }

  getTradeTaxReduction(allianceId: string): number {
    const alliance = this.alliances.get(allianceId);
    return alliance ? alliance.spaceStation.tradeTaxReduction : 0;
  }

  getResearchSpeedBonus(allianceId: string): number {
    const alliance = this.alliances.get(allianceId);
    return alliance ? alliance.spaceStation.researchSpeedBonus : 0;
  }

  declareWar(attackerAllianceId: string, defenderAllianceId: string): AllianceWar | null {
    if (attackerAllianceId === defenderAllianceId) {
      return null;
    }

    const attacker = this.alliances.get(attackerAllianceId);
    const defender = this.alliances.get(defenderAllianceId);

    if (!attacker || !defender) {
      return null;
    }

    const activeWar = Array.from(this.wars.values()).find((w: AllianceWar) =>
      w.status === 'active' &&
      ((w.allianceId1 === attackerAllianceId && w.allianceId2 === defenderAllianceId) ||
       (w.allianceId1 === defenderAllianceId && w.allianceId2 === attackerAllianceId))
    );

    if (activeWar) {
      return null;
    }

    const war: AllianceWar = {
      id: generateId(),
      allianceId1: attackerAllianceId,
      allianceId2: defenderAllianceId,
      startDate: new Date(),
      status: 'active',
      battleLogs: []
    };

    this.wars.set(war.id, war);
    attacker.wars.push(war);
    defender.wars.push(war);

    return war;
  }

  processAllianceBattle(
    warId: string,
    attackerFleets: Fleet[],
    defenderFleets: Fleet[],
    attackerTechLevel: number,
    defenderTechLevel: number,
    attackerAllianceId: string,
    defenderAllianceId: string
  ): BattleLog | null {
    const war = this.wars.get(warId);
    if (!war || war.status !== 'active') {
      return null;
    }

    const attackerTotalPower = attackerFleets.reduce(
      (sum, fleet) => sum + FleetSystem.calculateBattlePower(fleet, attackerTechLevel),
      0
    );

    const defenderTotalPower = defenderFleets.reduce(
      (sum, fleet) => sum + FleetSystem.calculateBattlePower(fleet, defenderTechLevel),
      0
    );

    const attackerTechBonus = 1 + attackerTechLevel * 0.15;
    const defenderTechBonus = 1 + defenderTechLevel * 0.15;

    const powerRatio = attackerTotalPower / (attackerTotalPower + defenderTotalPower);
    const attackerWinProbability = Math.min(Math.max(powerRatio * 1.1, 0.3), 0.75);

    const roll = Math.random();
    let result: 'win' | 'lose' | 'draw';

    if (Math.abs(roll - attackerWinProbability) < 0.08) {
      result = 'draw';
    } else if (roll < attackerWinProbability) {
      result = 'win';
    } else {
      result = 'lose';
    }

    const damageMultiplier = result === 'win' ? 0.6 : result === 'lose' ? 1.2 : 0.8;
    const totalDamages = (attackerTotalPower + defenderTotalPower) * 0.3 * damageMultiplier;

    const battleLog: BattleLog = {
      timestamp: new Date(),
      attackerId: attackerAllianceId,
      defenderId: defenderAllianceId,
      attackerPower: attackerTotalPower,
      defenderPower: defenderTotalPower,
      attackerTechBonus,
      defenderTechBonus,
      result: result === 'win' ? 'win' : result === 'lose' ? 'lose' : 'draw',
      damages: totalDamages
    };

    war.battleLogs.push(battleLog);

    return battleLog;
  }

  endWar(warId: string): boolean {
    const war = this.wars.get(warId);
    if (!war) return false;

    war.status = 'ended';
    return true;
  }

  getAlliance(allianceId: string): Alliance | undefined {
    return this.alliances.get(allianceId);
  }

  getAllAlliances(): Alliance[] {
    return Array.from(this.alliances.values());
  }

  getActiveWars(allianceId?: string): AllianceWar[] {
    let wars = Array.from(this.wars.values()).filter(w => w.status === 'active');
    if (allianceId) {
      wars = wars.filter(w => w.allianceId1 === allianceId || w.allianceId2 === allianceId);
    }
    return wars;
  }

  addControlledSector(allianceId: string, sectorId: string): boolean {
    const alliance = this.alliances.get(allianceId);
    if (!alliance) return false;

    if (!alliance.controlledSectors.includes(sectorId)) {
      alliance.controlledSectors.push(sectorId);
      return true;
    }
    return false;
  }

  getControlledSectorsCount(allianceId: string): number {
    const alliance = this.alliances.get(allianceId);
    return alliance ? alliance.controlledSectors.length : 0;
  }

  getAllianceBattleLogs(allianceId: string): BattleLog[] {
    const alliance = this.alliances.get(allianceId);
    if (!alliance) return [];

    const logs: BattleLog[] = [];
    for (const war of alliance.wars) {
      logs.push(...war.battleLogs);
    }
    return logs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }
}
