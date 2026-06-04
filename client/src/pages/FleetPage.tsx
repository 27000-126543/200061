import { useState, useEffect } from 'react';
import { useGameStore } from '../store';
import { socketClient } from '../socket';
import { Fleet, Ship, ShipType } from '../types';

const SHIP_CONFIG: Record<ShipType, {
  name: string;
  icon: string;
  baseFuel: number;
  baseOxygen: number;
  basePower: number;
  baseHealth: number;
  speed: number;
  cost: { energy: number; metal: number; crystal: number };
}> = {
  scout: {
    name: '侦察舰',
    icon: '🛸',
    baseFuel: 500,
    baseOxygen: 300,
    basePower: 50,
    baseHealth: 100,
    speed: 10,
    cost: { energy: 200, metal: 300, crystal: 50 }
  },
  cargo: {
    name: '运输舰',
    icon: '🚛',
    baseFuel: 800,
    baseOxygen: 500,
    basePower: 30,
    baseHealth: 150,
    speed: 5,
    cost: { energy: 300, metal: 500, crystal: 100 }
  },
  battleship: {
    name: '战列舰',
    icon: '⚔️',
    baseFuel: 1000,
    baseOxygen: 600,
    basePower: 200,
    baseHealth: 500,
    speed: 6,
    cost: { energy: 600, metal: 1000, crystal: 300 }
  },
  carrier: {
    name: '航母',
    icon: '🛳️',
    baseFuel: 1500,
    baseOxygen: 1000,
    basePower: 150,
    baseHealth: 800,
    speed: 4,
    cost: { energy: 1000, metal: 1500, crystal: 500 }
  }
};

const TARGET_SYSTEMS = [
  '阿尔法星系',
  '贝塔星区',
  '伽马星云',
  '德尔塔前线',
  '艾普西隆星域',
  '泽塔深空'
];

export default function FleetPage() {
  const { player, setPlayer } = useGameStore();
  const [selectedFleet, setSelectedFleet] = useState<Fleet | null>(null);
  const [newShipType, setNewShipType] = useState<ShipType>('scout');
  const [newFleetName, setNewFleetName] = useState('');
  const [targetSystem, setTargetSystem] = useState(TARGET_SYSTEMS[0]);
  const [exploringFleets, setExploringFleets] = useState<Record<string, { progress: number; events: any[] }>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (player?.fleets?.[0]) {
      setSelectedFleet(player.fleets[0]);
    }

    socketClient.on('fleet:createFleet:response', (data: any) => {
      if (data.success) {
        setPlayer({ ...player!, fleets: [...player!.fleets, data.fleet] });
        setMessage({ type: 'success', text: `舰队 ${data.fleet.name} 创建成功！` });
        setNewFleetName('');
      } else {
        setMessage({ type: 'error', text: data.message });
      }
      setTimeout(() => setMessage(null), 3000);
    });

    socketClient.on('fleet:createShip:response', (data: any) => {
      if (data.success && selectedFleet) {
        const updatedFleet = { ...selectedFleet, ships: [...selectedFleet.ships, data.ship] };
        setPlayer({
          ...player!,
          fleets: player!.fleets.map(f => f.id === selectedFleet.id ? updatedFleet : f)
        });
        setSelectedFleet(updatedFleet);
        setMessage({ type: 'success', text: `舰船 ${data.ship.name} 建造成功！` });
      } else {
        setMessage({ type: 'error', text: data.message || '建造失败' });
      }
      setTimeout(() => setMessage(null), 3000);
    });

    socketClient.on('fleet:exploration:response', (data: any) => {
      if (data.success) {
        setMessage({ type: 'success', text: `舰队已出发探索 ${data.mission.targetSystem}！` });
        setExploringFleets(prev => ({
          ...prev,
          [data.fleet.id]: { progress: 0, events: [] }
        }));
      } else {
        setMessage({ type: 'error', text: data.message });
      }
      setTimeout(() => setMessage(null), 3000);
    });

    socketClient.on('fleet:exploration:update', (data: any) => {
      setExploringFleets(prev => ({
        ...prev,
        [data.fleetId]: {
          progress: data.progress,
          events: [...(prev[data.fleetId]?.events || []), ...data.events]
        }
      }));

      if (player) {
        setPlayer({
          ...player,
          fleets: player.fleets.map(f => 
            f.id === data.fleetId ? { ...f, ships: data.ships, progress: data.progress } : f
          )
        });
      }
    });

    socketClient.on('fleet:exploration:complete', (data: any) => {
      setPlayer(data.player);
      setExploringFleets(prev => {
        const next = { ...prev };
        delete next[data.fleetId];
        return next;
      });
      setMessage({ 
        type: 'success', 
        text: `探索完成！${data.result.description} 获得 ${data.result.rewards.map((r: any) => `${r.amount} ${r.type}`).join(', ')}` 
      });
      setTimeout(() => setMessage(null), 5000);
    });

    return () => {
      socketClient.off('fleet:createFleet:response');
      socketClient.off('fleet:createShip:response');
      socketClient.off('fleet:exploration:response');
      socketClient.off('fleet:exploration:update');
      socketClient.off('fleet:exploration:complete');
    };
  }, [player, setPlayer, selectedFleet]);

  const createFleet = () => {
    if (!newFleetName.trim()) return;
    socketClient.emit('fleet:createFleet', { name: newFleetName.trim() });
  };

  const createShip = () => {
    if (!selectedFleet) return;
    const config = SHIP_CONFIG[newShipType];
    socketClient.emit('fleet:createShip', { 
      type: newShipType, 
      name: `${config.name} #${selectedFleet.ships.length + 1}` 
    });
  };

  const startExploration = () => {
    if (!selectedFleet || selectedFleet.ships.length === 0) return;
    socketClient.emit('fleet:startExploration', {
      fleetId: selectedFleet.id,
      targetSystem
    });
  };

  const allShips = player?.fleets.flatMap(f => f.ships) || [];
  const idleShips = allShips.filter(s => s.status === 'idle');

  if (!player) {
    return <div className="text-center text-gray-400">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">🚀 舰队管理</h1>
          <p className="text-gray-400">建造舰船，探索未知星系</p>
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-lg ${
          message.type === 'success' ? 'bg-green-900/50 border border-green-500 text-green-300' : 'bg-red-900/50 border border-red-500 text-red-300'
        }`}>
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-space-800 rounded-xl p-6 border border-space-700">
            <h2 className="text-lg font-semibold mb-4">舰队列表</h2>
            
            {player.fleets.length === 0 ? (
              <p className="text-gray-500">暂无舰队，请创建新舰队</p>
            ) : (
              <div className="space-y-4">
                {player.fleets.map((fleet) => {
                  const exploration = exploringFleets[fleet.id];
                  const isExploring = !!exploration;
                  
                  return (
                    <div
                      key={fleet.id}
                      onClick={() => setSelectedFleet(fleet)}
                      className={`p-4 rounded-lg cursor-pointer transition-all ${
                        selectedFleet?.id === fleet.id
                          ? 'bg-blue-600/30 border-2 border-blue-500'
                          : 'bg-space-700 hover:bg-space-600 border-2 border-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">🚀</span>
                          <div>
                            <h3 className="font-semibold">{fleet.name}</h3>
                            <p className="text-sm text-gray-400">
                              {fleet.ships.length} 艘舰船 · 战力 {fleet.totalPower.toFixed(0)}
                            </p>
                          </div>
                        </div>
                        {isExploring && (
                          <span className="px-3 py-1 bg-blue-600 text-white text-sm rounded-full animate-pulse">
                            探索中
                          </span>
                        )}
                      </div>

                      {isExploring && (
                        <div className="mt-3">
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-400">探索进度</span>
                            <span>{(exploration.progress * 100).toFixed(0)}%</span>
                          </div>
                          <div className="w-full h-2 bg-space-900 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500 transition-all duration-300"
                              style={{ width: `${exploration.progress * 100}%` }}
                            />
                          </div>
                          {exploration.events.length > 0 && (
                            <div className="mt-2 text-sm text-yellow-400">
                              ⚠️ {exploration.events[exploration.events.length - 1].description}
                            </div>
                          )}
                        </div>
                      )}

                      {fleet.ships.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {fleet.ships.slice(0, 5).map((ship) => (
                            <div
                              key={ship.id}
                              className="px-2 py-1 bg-space-900 rounded text-xs flex items-center gap-1"
                            >
                              <span>{SHIP_CONFIG[ship.type].icon}</span>
                              <span>{SHIP_CONFIG[ship.type].name}</span>
                              <div className="w-12 h-1.5 bg-space-700 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-green-500"
                                  style={{ width: `${(ship.health / ship.maxHealth) * 100}%` }}
                                />
                              </div>
                            </div>
                          ))}
                          {fleet.ships.length > 5 && (
                            <span className="px-2 py-1 text-xs text-gray-400">
                              +{fleet.ships.length - 5} 艘
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {selectedFleet && selectedFleet.ships.length > 0 && (
            <div className="bg-space-800 rounded-xl p-6 border border-space-700">
              <h2 className="text-lg font-semibold mb-4">舰船详情 - {selectedFleet.name}</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-gray-400 text-sm">
                      <th className="pb-3">舰船</th>
                      <th className="pb-3">状态</th>
                      <th className="pb-3">血量</th>
                      <th className="pb-3">燃料</th>
                      <th className="pb-3">氧气</th>
                      <th className="pb-3">战力</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {selectedFleet.ships.map((ship) => (
                      <tr key={ship.id} className="border-t border-space-700">
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{SHIP_CONFIG[ship.type].icon}</span>
                            <span>{ship.name}</span>
                          </div>
                        </td>
                        <td className="py-3">
                          <span className={`px-2 py-1 rounded text-xs ${
                            ship.status === 'idle' ? 'bg-green-900/50 text-green-400' :
                            ship.status === 'exploring' ? 'bg-blue-900/50 text-blue-400' :
                            'bg-red-900/50 text-red-400'
                          }`}>
                            {ship.status === 'idle' ? '待命' :
                             ship.status === 'exploring' ? '探索中' :
                             ship.status === 'fighting' ? '战斗中' : ship.status}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-2 bg-space-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-green-500"
                                style={{ width: `${(ship.health / ship.maxHealth) * 100}%` }}
                              />
                            </div>
                            <span className="text-xs">{(ship.health / ship.maxHealth * 100).toFixed(0)}%</span>
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-2 bg-space-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-yellow-500"
                                style={{ width: `${(ship.fuel / ship.maxFuel) * 100}%` }}
                              />
                            </div>
                            <span className="text-xs">{(ship.fuel / ship.maxFuel * 100).toFixed(0)}%</span>
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-2 bg-space-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-cyan-500"
                                style={{ width: `${(ship.oxygen / ship.maxOxygen) * 100}%` }}
                              />
                            </div>
                            <span className="text-xs">{(ship.oxygen / ship.maxOxygen * 100).toFixed(0)}%</span>
                          </div>
                        </td>
                        <td className="py-3 font-semibold">{ship.power.toFixed(0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">创建新舰队</h3>
            <div className="space-y-3">
              <input
                type="text"
                value={newFleetName}
                onChange={(e) => setNewFleetName(e.target.value)}
                placeholder="输入舰队名称"
                className="w-full px-3 py-2 bg-space-900 border border-space-600 rounded-lg text-white placeholder-gray-500"
              />
              <button
                onClick={createFleet}
                disabled={!newFleetName.trim()}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:text-gray-400 text-white rounded-lg transition-all"
              >
                创建舰队
              </button>
            </div>
          </div>

          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">建造舰船</h3>
            <p className="text-sm text-gray-400 mb-3">
              当前舰队: {selectedFleet?.name || '请先选择舰队'}
            </p>
            <div className="space-y-2 mb-3">
              {(Object.keys(SHIP_CONFIG) as ShipType[]).map((type) => {
                const config = SHIP_CONFIG[type];
                const canAfford = player.resources.energy >= config.cost.energy &&
                  player.resources.metal >= config.cost.metal &&
                  player.resources.crystal >= config.cost.crystal;

                return (
                  <button
                    key={type}
                    onClick={() => setNewShipType(type)}
                    disabled={!selectedFleet}
                    className={`w-full p-3 rounded-lg text-left transition-all ${
                      newShipType === type
                        ? 'bg-blue-600 text-white ring-2 ring-blue-400'
                        : selectedFleet
                        ? canAfford
                          ? 'bg-space-700 hover:bg-space-600 text-gray-300'
                          : 'bg-space-900 text-gray-600 cursor-not-allowed'
                        : 'bg-space-900 text-gray-600 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{config.icon}</span>
                      <span className="font-medium">{config.name}</span>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <span className="text-yellow-400">⚡{config.cost.energy}</span>
                      <span className="text-amber-500">⛏{config.cost.metal}</span>
                      <span className="text-cyan-400">💎{config.cost.crystal}</span>
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      战力: {config.basePower} · 速度: {config.speed}
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              onClick={createShip}
              disabled={!selectedFleet}
              className="w-full py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-800 disabled:text-gray-400 text-white rounded-lg transition-all"
            >
              建造舰船
            </button>
          </div>

          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">派遣探索</h3>
            <p className="text-sm text-gray-400 mb-3">
              舰队: {selectedFleet?.name || '请先选择舰队'}
            </p>
            {selectedFleet && (
              <>
                <p className="text-xs text-gray-500 mb-2">
                  舰船: {selectedFleet.ships.length} 艘 · 战力: {selectedFleet.totalPower.toFixed(0)}
                </p>
                <select
                  value={targetSystem}
                  onChange={(e) => setTargetSystem(e.target.value)}
                  className="w-full px-3 py-2 bg-space-900 border border-space-600 rounded-lg text-white mb-3"
                >
                  {TARGET_SYSTEMS.map((sys) => (
                    <option key={sys} value={sys}>{sys}</option>
                  ))}
                </select>
                <button
                  onClick={startExploration}
                  disabled={selectedFleet.ships.length === 0 || !!exploringFleets[selectedFleet.id]}
                  className="w-full py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 disabled:text-gray-400 text-white rounded-lg transition-all"
                >
                  {exploringFleets[selectedFleet.id] ? '探索中...' : '开始探索'}
                </button>
              </>
            )}
          </div>

          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">统计</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">总舰队数</span>
                <span>{player.fleets.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">总舰船数</span>
                <span>{allShips.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">待命中</span>
                <span className="text-green-400">{idleShips.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">总战力</span>
                <span className="text-blue-400">
                  {player.fleets.reduce((sum, f) => sum + f.totalPower, 0).toFixed(0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
