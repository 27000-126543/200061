import { useState, useEffect } from 'react';
import { useGameStore } from '../store';
import { socketClient } from '../socket';
import { EscortQuest, InvasionQuest, Fleet } from '../types';

export default function QuestPage() {
  const { player, setPlayer } = useGameStore();
  const [activeTab, setActiveTab] = useState<'escort' | 'invasion'>('escort');
  const [escortQuests, setEscortQuests] = useState<EscortQuest[]>([]);
  const [invasionQuest, setInvasionQuest] = useState<InvasionQuest | null>(null);
  const [selectedFleets, setSelectedFleets] = useState<string[]>([]);
  const [attacking, setAttacking] = useState(false);
  const [attackResult, setAttackResult] = useState<{ damage: number; message: string } | null>(null);

  useEffect(() => {
    socketClient.emit('quest:getEscortQuests');
    socketClient.emit('quest:getInvasion');

    const handleEscortResponse = (data: { quests: EscortQuest[] }) => {
      setEscortQuests(data.quests);
    };

    const handleInvasionResponse = (data: { quest: InvasionQuest }) => {
      setInvasionQuest(data.quest);
    };

    const handleJoinResponse = (data: { success: boolean }) => {
      if (data.success) {
        alert('加入任务成功！');
        socketClient.emit('quest:getEscortQuests');
        socketClient.emit('quest:getInvasion');
      } else {
        alert('加入失败');
      }
    };

    const handleAttackResponse = (data: any) => {
      setAttacking(false);
      if (data.success) {
        setAttackResult({
          damage: data.damage,
          message: `造成 ${data.damage.toLocaleString()} 点伤害！`
        });
        setInvasionQuest(prev => prev ? {
          ...prev,
          bossHealth: data.bossHealth,
          damageRanking: data.ranking
        } : null);
        if (player) {
          setPlayer({ ...player });
        }
        setTimeout(() => setAttackResult(null), 3000);
      } else {
        alert(data.message || '攻击失败');
      }
    };

    socketClient.on('quest:escort:response', handleEscortResponse);
    socketClient.on('quest:invasion:response', handleInvasionResponse);
    socketClient.on('quest:joinEscort:response', handleJoinResponse);
    socketClient.on('quest:joinInvasion:response', handleJoinResponse);
    socketClient.on('quest:attackBoss:response', handleAttackResponse);

    return () => {
      socketClient.off('quest:escort:response', handleEscortResponse);
      socketClient.off('quest:invasion:response', handleInvasionResponse);
      socketClient.off('quest:joinEscort:response', handleJoinResponse);
      socketClient.off('quest:joinInvasion:response', handleJoinResponse);
      socketClient.off('quest:attackBoss:response', handleAttackResponse);
    };
  }, [player]);

  const handleJoinEscort = (questId: string) => {
    socketClient.emit('quest:joinEscort', { questId });
  };

  const handleJoinInvasion = () => {
    socketClient.emit('quest:joinInvasion');
  };

  const handleAttackBoss = () => {
    if (selectedFleets.length === 0) {
      alert('请选择至少一支舰队！');
      return;
    }
    setAttacking(true);
    socketClient.emit('quest:attackBoss', { fleetIds: selectedFleets });
  };

  const toggleFleetSelection = (fleetId: string) => {
    setSelectedFleets(prev =>
      prev.includes(fleetId)
        ? prev.filter(id => id !== fleetId)
        : [...prev, fleetId]
    );
  };

  const getDangerColor = (level: number) => {
    if (level <= 2) return 'text-green-400';
    if (level <= 4) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getDangerText = (level: number) => {
    if (level <= 2) return '安全';
    if (level <= 4) return '中等';
    return '危险';
  };

  const bossHealthPercent = invasionQuest
    ? (invasionQuest.bossHealth / invasionQuest.bossMaxHealth) * 100
    : 0;

  const availableFleets = player?.fleets.filter(f => f.ships.length > 0) || [];

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-white mb-6">任务中心</h1>

      <div className="flex gap-4 mb-6">
        <button
          onClick={() => setActiveTab('escort')}
          className={`px-6 py-2 rounded-lg font-medium transition flex items-center gap-2 ${
            activeTab === 'escort'
              ? 'bg-cyan-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          <span>🚀</span>
          护送任务
        </button>
        <button
          onClick={() => setActiveTab('invasion')}
          className={`px-6 py-2 rounded-lg font-medium transition flex items-center gap-2 ${
            activeTab === 'invasion'
              ? 'bg-red-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          <span>👾</span>
          虫族入侵
          {invasionQuest && invasionQuest.status === 'active' && (
            <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full animate-pulse">
              进行中
            </span>
          )}
        </button>
      </div>

      {activeTab === 'escort' && (
        <div>
          <div className="bg-gray-800 rounded-lg p-4 mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">护送任务说明</h3>
            <p className="text-gray-400 text-sm">
              护送商船队安全抵达目的地，完成任务可获得丰厚奖励。危险等级越高，奖励越丰厚。
              每周更新一批新的护送任务。
            </p>
          </div>

          {escortQuests.length === 0 ? (
            <div className="text-center py-12 bg-gray-800 rounded-lg">
              <p className="text-gray-400 text-lg">暂无可用的护送任务</p>
              <p className="text-gray-500 text-sm mt-2">任务将在每周一刷新</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {escortQuests.map(quest => {
                const isJoined = player && quest.participants.includes(player.id);
                return (
                  <div key={quest.id} className="bg-gray-800 rounded-lg p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="text-xl font-bold text-cyan-400">{quest.name}</h3>
                        <p className="text-gray-400 text-sm mt-1">{quest.description}</p>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getDangerColor(quest.dangerLevel)} bg-gray-700`}>
                        {getDangerText(quest.dangerLevel)}
                      </span>
                    </div>

                    <div className="space-y-2 text-sm mb-4">
                      <div className="flex justify-between">
                        <span className="text-gray-400">目的地:</span>
                        <span className="text-white">{quest.destination}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">参与人数:</span>
                        <span className="text-white">{quest.participants.length} 人</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">预计奖励:</span>
                        <span className="text-yellow-400">
                          {(quest.dangerLevel * 500).toLocaleString()} 信用点
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleJoinEscort(quest.id)}
                      disabled={isJoined || quest.status === 'completed'}
                      className={`w-full py-2 rounded-lg font-semibold transition ${
                        isJoined
                          ? 'bg-green-600 text-white cursor-default'
                          : quest.status === 'completed'
                          ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                          : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                      }`}
                    >
                      {isJoined ? '✓ 已参加' : quest.status === 'completed' ? '已结束' : '参加任务'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'invasion' && (
        <div>
          {!invasionQuest ? (
            <div className="text-center py-12 bg-gray-800 rounded-lg">
              <p className="text-gray-400 text-lg">暂无虫族入侵事件</p>
              <p className="text-gray-500 text-sm mt-2">入侵事件会随机触发，请保持关注</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-gray-800 rounded-lg p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-2xl font-bold text-red-400 flex items-center gap-2">
                        <span className="text-3xl">👾</span>
                        {invasionQuest.name}
                      </h2>
                      <p className="text-gray-400 mt-1">{invasionQuest.description}</p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      invasionQuest.status === 'active'
                        ? 'bg-red-900 text-red-300 animate-pulse'
                        : 'bg-green-900 text-green-300'
                    }`}>
                      {invasionQuest.status === 'active' ? '战斗进行中' : '已击退'}
                    </span>
                  </div>

                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-gray-300">BOSS 生命值</span>
                      <span className="text-white font-mono">
                        {invasionQuest.bossHealth.toLocaleString()} / {invasionQuest.bossMaxHealth.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-6 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          bossHealthPercent > 50 ? 'bg-gradient-to-r from-green-500 to-green-400' :
                          bossHealthPercent > 25 ? 'bg-gradient-to-r from-yellow-500 to-yellow-400' :
                          'bg-gradient-to-r from-red-500 to-red-400'
                        }`}
                        style={{ width: `${bossHealthPercent}%` }}
                      />
                    </div>
                    <div className="text-center mt-2">
                      <span className={`text-2xl font-bold ${
                        bossHealthPercent > 50 ? 'text-green-400' :
                        bossHealthPercent > 25 ? 'text-yellow-400' :
                        'text-red-400'
                      }`}>
                        {bossHealthPercent.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {attackResult && (
                    <div className="bg-yellow-900/50 border border-yellow-500 rounded-lg p-4 mb-4 text-center">
                      <p className="text-yellow-400 text-xl font-bold animate-bounce">
                        ⚔️ {attackResult.message}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-sm text-gray-400 mb-4">
                    <span>参与玩家: {invasionQuest.participants.length} 人</span>
                    <span>伤害排名更新中...</span>
                  </div>

                  {invasionQuest.status === 'active' && (
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={handleJoinInvasion}
                        disabled={!!(player && invasionQuest.participants.includes(player.id))}
                        className={`py-3 rounded-lg font-semibold transition ${
                          player && invasionQuest.participants.includes(player.id)
                            ? 'bg-green-600 text-white cursor-default'
                            : 'bg-red-600 hover:bg-red-500 text-white'
                        }`}
                      >
                        {player && invasionQuest.participants.includes(player.id) ? '✓ 已参战' : '加入战斗'}
                      </button>
                      <button
                        onClick={handleAttackBoss}
                        disabled={!!(attacking || selectedFleets.length === 0 || !player || !invasionQuest.participants.includes(player.id))}
                        className={`py-3 rounded-lg font-semibold transition ${
                          attacking || selectedFleets.length === 0 || !player || !invasionQuest.participants.includes(player.id)
                            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white'
                        }`}
                      >
                        {attacking ? '攻击中...' : '⚔️ 发起攻击'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="bg-gray-800 rounded-lg p-6">
                  <h3 className="text-xl font-bold text-white mb-4">伤害排行榜</h3>
                  {invasionQuest.damageRanking.length === 0 ? (
                    <p className="text-gray-400 text-center py-4">暂无伤害数据</p>
                  ) : (
                    <div className="space-y-2">
                      {invasionQuest.damageRanking.slice(0, 10).map((entry, idx) => (
                        <div
                          key={entry.playerId}
                          className={`flex items-center p-3 rounded-lg ${
                            entry.playerId === player?.id
                              ? 'bg-cyan-900/50 border border-cyan-500'
                              : 'bg-gray-700'
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold mr-3 ${
                            idx === 0 ? 'bg-yellow-500 text-white' :
                            idx === 1 ? 'bg-gray-400 text-white' :
                            idx === 2 ? 'bg-orange-600 text-white' :
                            'bg-gray-600 text-gray-300'
                          }`}>
                            {idx + 1}
                          </div>
                          <div className="flex-1">
                            <p className="text-white font-medium">
                              玩家{entry.playerId.slice(0, 6)}
                              {entry.playerId === player?.id && (
                                <span className="ml-2 text-xs bg-cyan-600 px-2 py-0.5 rounded">我</span>
                              )}
                            </p>
                          </div>
                          <p className="text-orange-400 font-mono font-bold">
                            {entry.damage.toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-gray-800 rounded-lg p-6">
                  <h3 className="text-xl font-bold text-white mb-4">选择舰队</h3>
                  {availableFleets.length === 0 ? (
                    <p className="text-gray-400 text-center py-4">暂无可用舰队</p>
                  ) : (
                    <div className="space-y-2">
                      {availableFleets.map((fleet: Fleet) => (
                        <label
                          key={fleet.id}
                          className={`flex items-center p-3 rounded-lg cursor-pointer transition ${
                            selectedFleets.includes(fleet.id)
                              ? 'bg-cyan-900/50 border border-cyan-500'
                              : 'bg-gray-700 hover:bg-gray-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedFleets.includes(fleet.id)}
                            onChange={() => toggleFleetSelection(fleet.id)}
                            className="mr-3 w-5 h-5 rounded text-cyan-600"
                          />
                          <div className="flex-1">
                            <p className="text-white font-medium">{fleet.name}</p>
                            <p className="text-gray-400 text-sm">
                              {fleet.ships.length} 艘舰船 | 总战力: {fleet.totalPower.toLocaleString()}
                            </p>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                  {selectedFleets.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-gray-700">
                      <p className="text-gray-400 text-sm">已选择 {selectedFleets.length} 支舰队</p>
                      <p className="text-orange-400 font-bold">
                        预计总战力: {
                          availableFleets
                            .filter(f => selectedFleets.includes(f.id))
                            .reduce((sum, f) => sum + f.totalPower, 0)
                            .toLocaleString()
                        }
                      </p>
                    </div>
                  )}
                </div>

                <div className="bg-gray-800 rounded-lg p-6">
                  <h3 className="text-xl font-bold text-white mb-4">奖励说明</h3>
                  <ul className="space-y-2 text-gray-400 text-sm">
                    <li className="flex items-start gap-2">
                      <span className="text-yellow-400">🏆</span>
                      伤害前3名获得额外稀有奖励
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-yellow-400">💰</span>
                      根据伤害比例分配奖励
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-yellow-400">🎖️</span>
                      所有参与者获得参与奖励
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-yellow-400">⚡</span>
                      武器科技等级提升伤害
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
