import { useState, useEffect } from 'react';
import { useGameStore } from '../store';
import { socketClient } from '../socket';
import { BuildingType, Colony, Building } from '../types';

const GRID_SIZE = 20;
const CELL_SIZE = 32;

const BUILDING_CONFIG: Record<BuildingType, {
  name: string;
  icon: string;
  color: string;
  size: { width: number; height: number };
  cost: { energy: number; metal: number; crystal: number };
  description: string;
}> = {
  powerStation: {
    name: '能源站',
    icon: '⚡',
    color: 'bg-yellow-500',
    size: { width: 2, height: 2 },
    cost: { energy: 50, metal: 100, crystal: 20 },
    description: '生产能源供殖民地使用'
  },
  mine: {
    name: '矿场',
    icon: '⛏',
    color: 'bg-amber-700',
    size: { width: 3, height: 2 },
    cost: { energy: 30, metal: 50, crystal: 10 },
    description: '开采金属矿石'
  },
  factory: {
    name: '工厂',
    icon: '🏭',
    color: 'bg-slate-500',
    size: { width: 3, height: 3 },
    cost: { energy: 80, metal: 150, crystal: 50 },
    description: '加工金属生产晶体'
  },
  residential: {
    name: '居住区',
    icon: '🏠',
    color: 'bg-orange-200',
    size: { width: 2, height: 2 },
    cost: { energy: 40, metal: 80, crystal: 30 },
    description: '容纳殖民者'
  }
};

const RESOURCE_NODES: Record<string, { icon: string; color: string }> = {
  metal: { icon: 'M', color: 'bg-amber-600' },
  crystal: { icon: 'C', color: 'bg-cyan-500' },
  energy: { icon: 'E', color: 'bg-yellow-400' }
};

export default function ColonyPage() {
  const { player, setPlayer } = useGameStore();
  const [selectedColony, setSelectedColony] = useState<Colony | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingType | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{ x: number; y: number } | null>(null);
  const [aerialView, setAerialView] = useState<string[][] | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (player?.colonies?.[0]) {
      setSelectedColony(player.colonies[0]);
      socketClient.emit('colony:getAerialView', { colonyId: player.colonies[0].id });
    }

    socketClient.on('colony:aerialView:response', (data: any) => {
      setAerialView(data.view);
    });

    socketClient.on('colony:placeBuilding:response', (data: any) => {
      if (data.success) {
        setPlayer(data.colony.playerId ? player! : { ...player!, colonies: player!.colonies.map(c => 
          c.id === data.colony.id ? data.colony : c
        ) });
        setSelectedBuilding(null);
        setMessage({ type: 'success', text: `成功建造 ${BUILDING_CONFIG[data.building.type as keyof typeof BUILDING_CONFIG].name}！效率: ${(data.building.efficiency * 100).toFixed(1)}%` });
        socketClient.emit('colony:getAerialView', { colonyId: data.colony.id });
      } else {
        setMessage({ type: 'error', text: data.message });
      }
      setTimeout(() => setMessage(null), 3000);
    });

    return () => {
      socketClient.off('colony:aerialView:response');
      socketClient.off('colony:placeBuilding:response');
    };
  }, [player, setPlayer]);

  const handleCellClick = (x: number, y: number) => {
    if (!selectedBuilding || !selectedColony || !player) return;

    const config = BUILDING_CONFIG[selectedBuilding];
    if (x + config.size.width > GRID_SIZE || y + config.size.height > GRID_SIZE) {
      return;
    }

    socketClient.emit('colony:placeBuilding', {
      colonyId: selectedColony.id,
      buildingType: selectedBuilding,
      x,
      y
    });
  };

  const canPlaceAt = (x: number, y: number): boolean => {
    if (!selectedBuilding || !selectedColony) return false;
    
    const config = BUILDING_CONFIG[selectedBuilding];
    if (x + config.size.width > GRID_SIZE || y + config.size.height > GRID_SIZE) return false;

    if (!aerialView) return true;

    for (let dy = 0; dy < config.size.height; dy++) {
      for (let dx = 0; dx < config.size.width; dx++) {
        const cell = aerialView[y + dy]?.[x + dx];
        if (cell && cell !== '.' && !['M', 'C', 'E'].includes(cell)) {
          return false;
        }
      }
    }

    return true;
  };

  const calculateProduction = (colony: Colony) => {
    if (!player) return { energy: 0, metal: 0, crystal: 0 };
    
    let total = { energy: 0, metal: 0, crystal: 0 };
    for (const building of colony.buildings) {
      const config = BUILDING_CONFIG[building.type];
      const levelMult = 1 + (building.level - 1) * 0.5;
      const techMult = 1 + player.technologies.colonization * 0.08;
      
      if (building.type === 'powerStation') {
        total.energy += 10 * building.efficiency * levelMult * techMult * (1 + player.technologies.energy * 0.1);
      } else if (building.type === 'mine') {
        total.metal += 8 * building.efficiency * levelMult * techMult;
        total.energy -= 2 * levelMult;
      } else if (building.type === 'factory') {
        total.crystal += 5 * building.efficiency * levelMult * techMult;
        total.energy -= 3 * levelMult;
        total.metal -= 1 * levelMult;
      } else if (building.type === 'residential') {
        total.energy -= 1 * levelMult;
      }
    }
    return total;
  };

  const formatNumber = (num: number) => {
    return num.toFixed(1);
  };

  if (!player || !selectedColony) {
    return <div className="text-center text-gray-400">加载中...</div>;
  }

  const production = calculateProduction(selectedColony);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">🏠 殖民地建设</h1>
          <p className="text-gray-400">{selectedColony.name}</p>
        </div>
        <div className="flex gap-4">
          {player.colonies.map((colony, idx) => (
            <button
              key={colony.id}
              onClick={() => {
                setSelectedColony(colony);
                socketClient.emit('colony:getAerialView', { colonyId: colony.id });
              }}
              className={`px-4 py-2 rounded-lg transition-all ${
                selectedColony.id === colony.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-space-700 text-gray-300 hover:bg-space-600'
              }`}
            >
              殖民地 {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-lg ${
          message.type === 'success' ? 'bg-green-900/50 border border-green-500 text-green-300' : 'bg-red-900/50 border border-red-500 text-red-300'
        }`}>
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          <div className="bg-space-800 rounded-xl p-6 border border-space-700">
            <h2 className="text-lg font-semibold mb-4">殖民地地图</h2>
            
            <div className="relative bg-space-900 rounded-lg p-4 overflow-auto">
              <div 
                className="relative grid gap-px bg-space-700"
                style={{ 
                  gridTemplateColumns: `repeat(${GRID_SIZE}, ${CELL_SIZE}px)`,
                  width: 'fit-content'
                }}
              >
                {aerialView && aerialView.map((row, y) =>
                  row.map((cell, x) => {
                    const isResourceNode = ['M', 'C', 'E'].includes(cell);
                    const isBuilding = cell !== '.' && !isResourceNode;
                    const isHovered = hoveredCell?.x === x && hoveredCell?.y === y;
                    const canPlace = selectedBuilding && canPlaceAt(x, y);
                    const isInPreview = selectedBuilding && hoveredCell && 
                      x >= hoveredCell.x && 
                      x < hoveredCell.x + BUILDING_CONFIG[selectedBuilding].size.width &&
                      y >= hoveredCell.y && 
                      y < hoveredCell.y + BUILDING_CONFIG[selectedBuilding].size.height;

                    let cellClass = 'w-8 h-8 flex items-center justify-center text-xs transition-all cursor-pointer ';
                    
                    if (isResourceNode) {
                      const nodeType = cell === 'M' ? 'metal' : cell === 'C' ? 'crystal' : 'energy';
                      cellClass += `${RESOURCE_NODES[nodeType].color} text-white font-bold`;
                    } else if (isBuilding) {
                      cellClass += 'bg-blue-600/50 text-white';
                    } else {
                      cellClass += 'bg-space-800 hover:bg-space-700';
                    }

                    if (isInPreview) {
                      cellClass += canPlace ? ' bg-green-500/50' : ' bg-red-500/50';
                    }

                    return (
                      <div
                        key={`${x}-${y}`}
                        className={cellClass}
                        onMouseEnter={() => setHoveredCell({ x, y })}
                        onMouseLeave={() => setHoveredCell(null)}
                        onClick={() => handleCellClick(x, y)}
                      >
                        {isResourceNode && RESOURCE_NODES[cell === 'M' ? 'metal' : cell === 'C' ? 'crystal' : 'energy']?.icon}
                        {isBuilding && cell}
                        {isInPreview && selectedBuilding && hoveredCell && x === hoveredCell.x && y === hoveredCell.y && (
                          <span className="absolute text-lg">{BUILDING_CONFIG[selectedBuilding].icon}</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-4 flex gap-6 text-sm text-gray-400">
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 bg-yellow-400 rounded"></span>
                  <span>能源矿脉</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 bg-amber-600 rounded"></span>
                  <span>金属矿脉</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 bg-cyan-500 rounded"></span>
                  <span>晶体矿脉</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 bg-blue-600/50 rounded"></span>
                  <span>建筑</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">选择建筑</h3>
            <div className="space-y-2">
              {(Object.keys(BUILDING_CONFIG) as BuildingType[]).map((type) => {
                const config = BUILDING_CONFIG[type];
                const canAfford = 
                  player.resources.energy >= config.cost.energy &&
                  player.resources.metal >= config.cost.metal &&
                  player.resources.crystal >= config.cost.crystal;

                return (
                  <button
                    key={type}
                    onClick={() => setSelectedBuilding(selectedBuilding === type ? null : type)}
                    disabled={!canAfford}
                    className={`w-full p-3 rounded-lg text-left transition-all ${
                      selectedBuilding === type
                        ? 'bg-blue-600 text-white ring-2 ring-blue-400'
                        : canAfford
                        ? 'bg-space-700 hover:bg-space-600 text-gray-300'
                        : 'bg-space-900 text-gray-600 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{config.icon}</span>
                      <span className="font-medium">{config.name}</span>
                    </div>
                    <p className="text-xs opacity-70 mb-2">{config.description}</p>
                    <div className="flex gap-2 text-xs">
                      <span className="text-yellow-400">⚡{config.cost.energy}</span>
                      <span className="text-amber-500">⛏{config.cost.metal}</span>
                      <span className="text-cyan-400">💎{config.cost.crystal}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">殖民地信息</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">综合效率</span>
                <span className="text-green-400">{(selectedColony.overallEfficiency * 100).toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">建筑数量</span>
                <span>{selectedColony.buildings.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">人口</span>
                <span>{selectedColony.population}/{selectedColony.maxPopulation}</span>
              </div>
            </div>
          </div>

          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">每小时产出</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-yellow-400">⚡ 能源</span>
                <span className={production.energy >= 0 ? 'text-green-400' : 'text-red-400'}>
                  {production.energy >= 0 ? '+' : ''}{formatNumber(production.energy)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-500">⛏ 金属</span>
                <span className={production.metal >= 0 ? 'text-green-400' : 'text-red-400'}>
                  {production.metal >= 0 ? '+' : ''}{formatNumber(production.metal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-cyan-400">💎 晶体</span>
                <span className={production.crystal >= 0 ? 'text-green-400' : 'text-red-400'}>
                  {production.crystal >= 0 ? '+' : ''}{formatNumber(production.crystal)}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">建筑列表</h3>
            <div className="space-y-2 max-h-60 overflow-auto">
              {selectedColony.buildings.length === 0 ? (
                <p className="text-gray-500 text-sm">暂无建筑</p>
              ) : (
                selectedColony.buildings.map((building: Building) => (
                  <div key={building.id} className="flex items-center justify-between p-2 bg-space-700 rounded-lg text-sm">
                    <div className="flex items-center gap-2">
                      <span>{BUILDING_CONFIG[building.type].icon}</span>
                      <span>{BUILDING_CONFIG[building.type].name}</span>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-400">Lv.{building.level}</div>
                      <div className="text-xs text-green-400">{(building.efficiency * 100).toFixed(0)}%</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
