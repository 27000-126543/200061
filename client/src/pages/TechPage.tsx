import { useState, useEffect } from 'react';
import { useGameStore } from '../store';
import { socketClient } from '../socket';
import { TechType } from '../types';

const TECH_TREES: Record<TechType, {
  name: string;
  icon: string;
  color: string;
  description: string;
  maxLevel: number;
  nodes: Array<{
    id: string;
    name: string;
    description: string;
    level: number;
    cost: { energy: number; metal: number; crystal: number };
  }>;
}> = {
  energy: {
    name: '能源科技',
    icon: '⚡',
    color: 'from-yellow-500 to-orange-500',
    description: '提升能源产出效率，解锁高级能源建筑',
    maxLevel: 10,
    nodes: [
      { id: 'e1', name: '基础反应堆', description: '能源产出 +10%', level: 1, cost: { energy: 100, metal: 50, crystal: 20 } },
      { id: 'e2', name: '高效涡轮', description: '能源产出 +20%', level: 3, cost: { energy: 300, metal: 150, crystal: 80 } },
      { id: 'e3', name: '核聚变技术', description: '能源产出 +35%', level: 5, cost: { energy: 800, metal: 400, crystal: 200 } },
      { id: 'e4', name: '反物质引擎', description: '能源产出 +50%', level: 7, cost: { energy: 2000, metal: 1000, crystal: 500 } },
      { id: 'e5', name: '零点能量', description: '能源产出 +75%', level: 10, cost: { energy: 5000, metal: 2500, crystal: 1500 } },
    ]
  },
  weapon: {
    name: '武器科技',
    icon: '🔫',
    color: 'from-red-500 to-pink-500',
    description: '提升舰队战斗力，解锁高级武器系统',
    maxLevel: 10,
    nodes: [
      { id: 'w1', name: '激光炮', description: '舰队战力 +10%', level: 1, cost: { energy: 80, metal: 100, crystal: 30 } },
      { id: 'w2', name: '导弹系统', description: '舰队战力 +20%', level: 3, cost: { energy: 250, metal: 300, crystal: 100 } },
      { id: 'w3', name: '等离子炮', description: '舰队战力 +35%', level: 5, cost: { energy: 600, metal: 800, crystal: 250 } },
      { id: 'w4', name: '量子武器', description: '舰队战力 +50%', level: 7, cost: { energy: 1500, metal: 2000, crystal: 600 } },
      { id: 'w5', name: '反物质炮', description: '舰队战力 +75%', level: 10, cost: { energy: 4000, metal: 5000, crystal: 2000 } },
    ]
  },
  colonization: {
    name: '殖民科技',
    icon: '🏠',
    color: 'from-green-500 to-teal-500',
    description: '提升殖民地效率，解锁新殖民地',
    maxLevel: 10,
    nodes: [
      { id: 'c1', name: '生物圈维持', description: '人口上限 +10%', level: 1, cost: { energy: 120, metal: 80, crystal: 40 } },
      { id: 'c2', name: '地下城市', description: '人口上限 +25%', level: 3, cost: { energy: 350, metal: 250, crystal: 120 } },
      { id: 'c3', name: '海洋殖民', description: '可建造海域建筑', level: 5, cost: { energy: 900, metal: 600, crystal: 300 } },
      { id: 'c4', name: '大气改造', description: '人口上限 +50%', level: 7, cost: { energy: 2200, metal: 1500, crystal: 700 } },
      { id: 'c5', name: '星际移民', description: '可建造新殖民地', level: 10, cost: { energy: 5500, metal: 3500, crystal: 1800 } },
    ]
  },
  trade: {
    name: '贸易科技',
    icon: '💰',
    color: 'from-blue-500 to-indigo-500',
    description: '降低交易成本，提升贸易收益',
    maxLevel: 10,
    nodes: [
      { id: 't1', name: '贸易协定', description: '交易手续费 -5%', level: 1, cost: { energy: 60, metal: 60, crystal: 60 } },
      { id: 't2', name: '市场分析', description: '交易手续费 -10%', level: 3, cost: { energy: 200, metal: 200, crystal: 200 } },
      { id: 't3', name: '星际运输', description: '可跨星系交易', level: 5, cost: { energy: 500, metal: 500, crystal: 500 } },
      { id: 't4', name: '金融网络', description: '交易手续费 -20%', level: 7, cost: { energy: 1200, metal: 1200, crystal: 1200 } },
      { id: 't5', name: '星际银行', description: '交易手续费 -30%', level: 10, cost: { energy: 3000, metal: 3000, crystal: 3000 } },
    ]
  }
};

export default function TechPage() {
  const { player, setPlayer } = useGameStore();
  const [selectedTech, setSelectedTech] = useState<TechType>('energy');
  const [researching, setResearching] = useState(false);
  const [researchProgress, setResearchProgress] = useState<Record<string, number>>({});

  useEffect(() => {
    socketClient.on('tech:research:response', handleResearchResponse);
    return () => {
      socketClient.off('tech:research:response', handleResearchResponse);
    };
  }, []);

  const handleResearchResponse = (data: any) => {
    if (data.success) {
      setPlayer({ ...player!, technologies: data.technologies, resources: data.resources });
      alert('科技研发成功！');
    } else {
      alert(data.message || '研发失败');
    }
    setResearching(false);
  };

  const canAfford = (cost: { energy: number; metal: number; crystal: number }) => {
    if (!player) return false;
    return player.resources.energy >= cost.energy &&
           player.resources.metal >= cost.metal &&
           player.resources.crystal >= cost.crystal;
  };

  const handleResearch = (techType: TechType) => {
    if (researching) return;
    
    const currentLevel = player?.technologies[techType] || 0;
    const techTree = TECH_TREES[techType];
    const nextNode = techTree.nodes.find(n => n.level > currentLevel);
    
    if (!nextNode) {
      alert('该科技树已研发完成！');
      return;
    }

    if (!canAfford(nextNode.cost)) {
      alert('资源不足！');
      return;
    }

    setResearching(true);
    setResearchProgress(prev => ({ ...prev, [techType]: 0 }));

    const totalTime = 3000;
    const interval = 100;
    let progress = 0;

    const timer = setInterval(() => {
      progress += (interval / totalTime) * 100;
      if (progress >= 100) {
        clearInterval(timer);
        setResearchProgress(prev => ({ ...prev, [techType]: 100 }));
        socketClient.emit('tech:research', { techType });
      } else {
        setResearchProgress(prev => ({ ...prev, [techType]: progress }));
      }
    }, interval);
  };

  const currentTech = player?.technologies[selectedTech] || 0;
  const techTree = TECH_TREES[selectedTech];
  const nextNode = techTree.nodes.find(n => n.level > currentTech);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-white">科技树</h1>
        {player && (
          <div className="flex gap-4 bg-gray-800 rounded-lg px-4 py-2">
            <span className="text-yellow-400">⚡ {player.resources.energy.toLocaleString()}</span>
            <span className="text-orange-400">⚙ {player.resources.metal.toLocaleString()}</span>
            <span className="text-cyan-400">💎 {player.resources.crystal.toLocaleString()}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        {(Object.keys(TECH_TREES) as TechType[]).map(tech => {
          const tree = TECH_TREES[tech];
          const level = player?.technologies[tech] || 0;
          return (
            <button
              key={tech}
              onClick={() => setSelectedTech(tech)}
              className={`p-4 rounded-lg transition-all ${
                selectedTech === tech
                  ? 'bg-gray-700 ring-2 ring-cyan-400'
                  : 'bg-gray-800 hover:bg-gray-700'
              }`}
            >
              <div className="text-3xl mb-2">{tree.icon}</div>
              <div className="text-white font-semibold">{tree.name}</div>
              <div className="text-gray-400 text-sm mt-1">Lv.{level}/{tree.maxLevel}</div>
              <div className="w-full bg-gray-600 rounded-full h-2 mt-2">
                <div
                  className={`bg-gradient-to-r ${tree.color} h-2 rounded-full transition-all`}
                  style={{ width: `${(level / tree.maxLevel) * 100}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-gray-800 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                <span className="text-3xl">{techTree.icon}</span>
                {techTree.name}
              </h2>
              <p className="text-gray-400 mt-1">{techTree.description}</p>
            </div>
            <div className="text-right">
              <p className="text-gray-400 text-sm">当前等级</p>
              <p className="text-3xl font-bold text-cyan-400">Lv.{currentTech}</p>
            </div>
          </div>

          <div className="space-y-4">
            {techTree.nodes.map((node, idx) => {
              const isUnlocked = currentTech >= node.level;
              const isNext = nextNode?.id === node.id;
              const progress = researchProgress[selectedTech] || 0;

              return (
                <div
                  key={node.id}
                  className={`relative p-4 rounded-lg border-2 transition-all ${
                    isUnlocked
                      ? 'bg-gray-700 border-green-500'
                      : isNext
                      ? 'bg-gray-700 border-cyan-500'
                      : 'bg-gray-750 border-gray-600 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className={`font-semibold ${
                          isUnlocked ? 'text-green-400' : isNext ? 'text-cyan-400' : 'text-gray-400'
                        }`}>
                          {node.name}
                        </h3>
                        <span className="bg-gray-600 px-2 py-0.5 rounded text-xs text-gray-300">
                          Lv.{node.level}
                        </span>
                        {isUnlocked && (
                          <span className="text-green-400 text-sm">✓ 已解锁</span>
                        )}
                      </div>
                      <p className="text-gray-400 text-sm mt-1">{node.description}</p>
                      <div className="flex gap-4 mt-2 text-sm">
                        <span className={player && player.resources.energy >= node.cost.energy ? 'text-yellow-400' : 'text-red-400'}>
                          ⚡ {node.cost.energy}
                        </span>
                        <span className={player && player.resources.metal >= node.cost.metal ? 'text-orange-400' : 'text-red-400'}>
                          ⚙ {node.cost.metal}
                        </span>
                        <span className={player && player.resources.crystal >= node.cost.crystal ? 'text-cyan-400' : 'text-red-400'}>
                          💎 {node.cost.crystal}
                        </span>
                      </div>
                    </div>
                    {isNext && (
                      <button
                        onClick={() => handleResearch(selectedTech)}
                        disabled={researching || !canAfford(node.cost)}
                        className={`px-6 py-2 rounded-lg font-semibold transition ${
                          researching || !canAfford(node.cost)
                            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white'
                        }`}
                      >
                        {researching && researchProgress[selectedTech] > 0 ? '研发中...' : '研发'}
                      </button>
                    )}
                  </div>

                  {isNext && researching && progress > 0 && (
                    <div className="mt-3">
                      <div className="w-full bg-gray-600 rounded-full h-3">
                        <div
                          className="bg-gradient-to-r from-cyan-500 to-blue-500 h-3 rounded-full transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className="text-center text-gray-400 text-sm mt-1">{progress.toFixed(0)}%</p>
                    </div>
                  )}

                  {idx < techTree.nodes.length - 1 && (
                    <div className="absolute left-8 -bottom-4 w-0.5 h-4 bg-gray-600" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold text-white mb-4">科技加成总览</h3>
            <div className="space-y-4">
              {(Object.keys(TECH_TREES) as TechType[]).map(tech => {
                const level = player?.technologies[tech] || 0;
                let bonus = 0;
                TECH_TREES[tech].nodes.forEach(node => {
                  if (level >= node.level) {
                    const match = node.description.match(/\+(\d+)%/);
                    if (match) bonus += parseInt(match[1]);
                  }
                });
                return (
                  <div key={tech} className="flex items-center justify-between">
                    <span className="text-gray-300">{TECH_TREES[tech].name}</span>
                    <span className={`font-bold ${bonus > 0 ? 'text-green-400' : 'text-gray-500'}`}>
                      +{bonus}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold text-white mb-4">研发提示</h3>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li className="flex items-start gap-2">
                <span className="text-cyan-400">•</span>
                科技研发需要消耗能源、金属和晶体资源
              </li>
              <li className="flex items-start gap-2">
                <span className="text-cyan-400">•</span>
                科技等级越高，解锁的效果越强大
              </li>
              <li className="flex items-start gap-2">
                <span className="text-cyan-400">•</span>
                加入联盟可获得科研加速加成
              </li>
              <li className="flex items-start gap-2">
                <span className="text-cyan-400">•</span>
                建议优先升级能源科技，提高资源产出
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
