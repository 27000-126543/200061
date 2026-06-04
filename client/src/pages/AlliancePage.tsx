import { useState, useEffect } from 'react';
import { useGameStore } from '../store';
import { socketClient } from '../socket';
import { Alliance } from '../types';

export default function AlliancePage() {
  const { player, setPlayer } = useGameStore();
  const [alliances, setAlliances] = useState<Alliance[]>([]);
  const [currentAlliance, setCurrentAlliance] = useState<Alliance | null>(null);
  const [newAllianceName, setNewAllianceName] = useState('');
  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'my'>('list');
  const [warLogs, setWarLogs] = useState<Array<{ id: string; date: string; description: string; result: string }>>([
    { id: '1', date: '2024-01-15', description: '与星际海盗联盟在阿尔法星系交战', result: '胜利' },
    { id: '2', date: '2024-01-10', description: '联合贸易联盟争夺贝塔矿脉', result: '平局' },
    { id: '3', date: '2024-01-05', description: '抵御暗影帝国入侵', result: '胜利' },
  ]);

  useEffect(() => {
    socketClient.emit('alliance:getAll');
    
    const handleAllianceList = (data: { alliances: Alliance[] }) => {
      setAlliances(data.alliances);
      if (player?.allianceId) {
        const my = data.alliances.find(a => a.id === player.allianceId);
        setCurrentAlliance(my || null);
      }
    };

    socketClient.on('alliance:all:response', handleAllianceList);
    socketClient.on('alliance:create:response', handleCreateResponse);
    socketClient.on('alliance:join:response', handleJoinResponse);
    socketClient.on('alliance:leave:response', handleLeaveResponse);
    socketClient.on('alliance:upgrade:response', handleUpgradeResponse);

    return () => {
      socketClient.off('alliance:all:response', handleAllianceList);
      socketClient.off('alliance:create:response', handleCreateResponse);
      socketClient.off('alliance:join:response', handleJoinResponse);
      socketClient.off('alliance:leave:response', handleLeaveResponse);
      socketClient.off('alliance:upgrade:response', handleUpgradeResponse);
    };
  }, [player?.allianceId]);

  const handleCreateResponse = (data: any) => {
    if (data.success) {
      alert('联盟创建成功！');
      setCurrentAlliance(data.alliance);
      if (player) {
        setPlayer({ ...player, allianceId: data.alliance.id });
      }
      setActiveTab('my');
      socketClient.emit('alliance:getAll');
    } else {
      alert(data.message || '创建失败');
    }
  };

  const handleJoinResponse = (data: any) => {
    if (data.success) {
      alert('加入联盟成功！');
      setCurrentAlliance(data.alliance);
      if (player) {
        setPlayer({ ...player, allianceId: data.alliance.id });
      }
      setActiveTab('my');
      socketClient.emit('alliance:getAll');
    } else {
      alert(data.message || '加入失败');
    }
  };

  const handleLeaveResponse = (data: any) => {
    if (data.success) {
      alert('已退出联盟');
      setCurrentAlliance(null);
      if (player) {
        setPlayer({ ...player, allianceId: undefined });
      }
      setActiveTab('list');
      socketClient.emit('alliance:getAll');
    } else {
      alert(data.message || '退出失败');
    }
  };

  const handleUpgradeResponse = (data: any) => {
    if (data.success) {
      alert('空间站升级成功！');
      setCurrentAlliance(data.alliance);
      socketClient.emit('alliance:getAll');
    } else {
      alert(data.message || '升级失败');
    }
  };

  const handleCreateAlliance = () => {
    if (!newAllianceName.trim()) {
      alert('请输入联盟名称');
      return;
    }
    socketClient.emit('alliance:create', { name: newAllianceName });
  };

  const handleJoinAlliance = (allianceId: string) => {
    socketClient.emit('alliance:join', { allianceId });
  };

  const handleLeaveAlliance = () => {
    if (confirm('确定要退出联盟吗？')) {
      socketClient.emit('alliance:leave');
    }
  };

  const handleUpgradeStation = () => {
    socketClient.emit('alliance:upgradeStation');
  };

  const handleDeclareWar = (allianceId: string) => {
    if (confirm('确定要宣战吗？这将引发联盟战争！')) {
      alert('宣战功能已触发（演示模式）');
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-white mb-6">联盟系统</h1>

      {player?.allianceId && currentAlliance ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-gray-800 rounded-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-cyan-400">{currentAlliance.name}</h2>
                  <p className="text-gray-400 mt-1">成员数: {currentAlliance.members.length}</p>
                </div>
                <button
                  onClick={handleLeaveAlliance}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition"
                >
                  退出联盟
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-gray-700 rounded-lg p-4 text-center">
                  <p className="text-gray-400 text-sm">空间站等级</p>
                  <p className="text-2xl font-bold text-yellow-400">Lv.{currentAlliance.spaceStation.level}</p>
                </div>
                <div className="bg-gray-700 rounded-lg p-4 text-center">
                  <p className="text-gray-400 text-sm">贸易税减免</p>
                  <p className="text-2xl font-bold text-green-400">{(currentAlliance.spaceStation.tradeTaxReduction * 100).toFixed(0)}%</p>
                </div>
                <div className="bg-gray-700 rounded-lg p-4 text-center">
                  <p className="text-gray-400 text-sm">科研加速</p>
                  <p className="text-2xl font-bold text-blue-400">+{(currentAlliance.spaceStation.researchSpeedBonus * 100).toFixed(0)}%</p>
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={handleUpgradeStation}
                  className="flex-1 py-3 bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500 text-white rounded-lg font-semibold transition"
                >
                  升级空间站 (消耗: 1000 晶体)
                </button>
              </div>
            </div>

            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-xl font-bold text-white mb-4">战争日志</h3>
              <div className="space-y-3">
                {warLogs.map(log => (
                  <div key={log.id} className="bg-gray-700 rounded-lg p-4 flex items-center justify-between">
                    <div>
                      <p className="text-white font-medium">{log.description}</p>
                      <p className="text-gray-400 text-sm">{log.date}</p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      log.result === '胜利' ? 'bg-green-900 text-green-300' :
                      log.result === '失败' ? 'bg-red-900 text-red-300' :
                      'bg-yellow-900 text-yellow-300'
                    }`}>
                      {log.result}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-xl font-bold text-white mb-4">联盟成员</h3>
              <div className="space-y-2">
                {currentAlliance.members.map((member, idx) => (
                  <div key={idx} className="bg-gray-700 rounded-lg p-3 flex items-center justify-between">
                    <div>
                      <p className="text-white font-medium">玩家{member.playerId.slice(0, 6)}</p>
                      <p className="text-gray-400 text-sm">加入: {member.joinDate}</p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs ${
                      member.role === 'leader' ? 'bg-yellow-600' :
                      member.role === 'officer' ? 'bg-blue-600' :
                      'bg-gray-600'
                    }`}>
                      {member.role === 'leader' ? '盟主' : member.role === 'officer' ? '官员' : '成员'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-xl font-bold text-white mb-4">控制星区</h3>
              <div className="space-y-2">
                {currentAlliance.controlledSectors.map((sector, idx) => (
                  <div key={idx} className="bg-gray-700 rounded-lg p-3 flex items-center">
                    <span className="text-cyan-400 mr-2">★</span>
                    <span className="text-white">{sector}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => setActiveTab('list')}
              className={`px-6 py-2 rounded-lg font-medium transition ${
                activeTab === 'list'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              联盟列表
            </button>
            <button
              onClick={() => setActiveTab('create')}
              className={`px-6 py-2 rounded-lg font-medium transition ${
                activeTab === 'create'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              创建联盟
            </button>
          </div>

          {activeTab === 'list' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {alliances.length === 0 ? (
                <div className="col-span-full bg-gray-800 rounded-lg p-8 text-center">
                  <p className="text-gray-400 text-lg">暂无联盟，成为第一个创建联盟的人吧！</p>
                </div>
              ) : (
                alliances.map(alliance => (
                  <div key={alliance.id} className="bg-gray-800 rounded-lg p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xl font-bold text-cyan-400">{alliance.name}</h3>
                      <span className="bg-gray-700 px-2 py-1 rounded text-sm text-gray-300">
                        {alliance.members.length}人
                      </span>
                    </div>
                    <div className="space-y-2 mb-4 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-400">空间站:</span>
                        <span className="text-yellow-400">Lv.{alliance.spaceStation.level}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">贸易税减:</span>
                        <span className="text-green-400">{(alliance.spaceStation.tradeTaxReduction * 100).toFixed(0)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">科研加速:</span>
                        <span className="text-blue-400">+{(alliance.spaceStation.researchSpeedBonus * 100).toFixed(0)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">控制星区:</span>
                        <span className="text-white">{alliance.controlledSectors.length}个</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleJoinAlliance(alliance.id)}
                        className="flex-1 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition"
                      >
                        加入
                      </button>
                      <button
                        onClick={() => handleDeclareWar(alliance.id)}
                        className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition"
                        title="宣战"
                      >
                        ⚔
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'create' && (
            <div className="max-w-md mx-auto bg-gray-800 rounded-lg p-8">
              <h3 className="text-2xl font-bold text-white mb-6 text-center">创建新联盟</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-gray-300 mb-2">联盟名称</label>
                  <input
                    type="text"
                    value={newAllianceName}
                    onChange={(e) => setNewAllianceName(e.target.value)}
                    placeholder="请输入联盟名称"
                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="bg-gray-700 rounded-lg p-4">
                  <p className="text-gray-300 text-sm">创建联盟需要消耗:</p>
                  <div className="flex gap-4 mt-2">
                    <span className="text-yellow-400">💎 晶体: 500</span>
                    <span className="text-orange-400">⚙ 金属: 1000</span>
                  </div>
                </div>
                <button
                  onClick={handleCreateAlliance}
                  className="w-full py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-lg font-semibold transition"
                >
                  创建联盟
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
