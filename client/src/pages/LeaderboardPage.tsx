import { useState, useEffect } from 'react';
import { useGameStore } from '../store';
import { socketClient } from '../socket';
import { LeaderboardEntry } from '../types';

type LeaderboardType = 'power' | 'wealth' | 'colony' | 'tech';

const LEADERBOARD_CONFIG: Record<LeaderboardType, {
  name: string;
  icon: string;
  color: string;
  unit: string;
}> = {
  power: {
    name: '战斗力排行',
    icon: '⚔️',
    color: 'from-red-500 to-orange-500',
    unit: '战力'
  },
  wealth: {
    name: '财富排行',
    icon: '💰',
    color: 'from-yellow-500 to-amber-500',
    unit: '信用点'
  },
  colony: {
    name: '殖民地排行',
    icon: '🏠',
    color: 'from-green-500 to-teal-500',
    unit: '效率'
  },
  tech: {
    name: '科技排行',
    icon: '🔬',
    color: 'from-blue-500 to-indigo-500',
    unit: '科技点'
  }
};

export default function LeaderboardPage() {
  const { player } = useGameStore();
  const [selectedTab, setSelectedTab] = useState<LeaderboardType>('power');
  const [leaderboards, setLeaderboards] = useState<Record<LeaderboardType, LeaderboardEntry[]>>({
    power: [],
    wealth: [],
    colony: [],
    tech: []
  });
  const [generatingReport, setGeneratingReport] = useState(false);

  useEffect(() => {
    socketClient.emit('leaderboard:getAll');

    const handleLeaderboardResponse = (data: { leaderboards: Record<LeaderboardType, LeaderboardEntry[]> }) => {
      setLeaderboards(data.leaderboards);
    };

    const handleReportResponse = (data: any) => {
      setGeneratingReport(false);
      if (data.success) {
        window.open(data.downloadUrl, '_blank');
        alert('报告生成成功！正在下载...');
      } else {
        alert(data.message || '报告生成失败');
      }
    };

    socketClient.on('leaderboard:all:response', handleLeaderboardResponse);
    socketClient.on('report:generate:response', handleReportResponse);

    return () => {
      socketClient.off('leaderboard:all:response', handleLeaderboardResponse);
      socketClient.off('report:generate:response', handleReportResponse);
    };
  }, []);

  const handleGenerateReport = () => {
    if (generatingReport) return;
    setGeneratingReport(true);
    socketClient.emit('report:generate');
  };

  const currentData = leaderboards[selectedTab] || [];
  const config = LEADERBOARD_CONFIG[selectedTab];

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-500 to-amber-500 text-white';
      case 2:
        return 'bg-gradient-to-r from-gray-400 to-gray-500 text-white';
      case 3:
        return 'bg-gradient-to-r from-orange-600 to-orange-700 text-white';
      default:
        return 'bg-gray-700 text-gray-300';
    }
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return '🥇';
      case 2:
        return '🥈';
      case 3:
        return '🥉';
      default:
        return `#${rank}`;
    }
  };

  const findMyRank = () => {
    if (!player) return null;
    for (const type of Object.keys(LEADERBOARD_CONFIG) as LeaderboardType[]) {
      const entry = leaderboards[type]?.find(e => e.playerId === player.id);
      if (entry) {
        return { type, rank: entry.rank, value: entry.value };
      }
    }
    return null;
  };

  const myRank = findMyRank();

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-white">排行榜</h1>
        <button
          onClick={handleGenerateReport}
          disabled={generatingReport}
          className={`px-6 py-2 rounded-lg font-semibold transition ${
            generatingReport
              ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white'
          }`}
        >
          {generatingReport ? '生成中...' : '📄 导出PDF报告'}
        </button>
      </div>

      {myRank && (
        <div className="bg-gradient-to-r from-cyan-900 to-blue-900 rounded-lg p-4 mb-6 flex items-center justify-between">
          <div>
            <p className="text-gray-300">我的排名</p>
            <p className="text-2xl font-bold text-white">
              {LEADERBOARD_CONFIG[myRank.type].name} 第 <span className="text-cyan-400">{myRank.rank}</span> 名
            </p>
          </div>
          <div className="text-right">
            <p className="text-gray-300">当前{LEADERBOARD_CONFIG[myRank.type].unit}</p>
            <p className="text-2xl font-bold text-cyan-400">
              {myRank.value.toLocaleString()}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-4 gap-4 mb-6">
        {(Object.keys(LEADERBOARD_CONFIG) as LeaderboardType[]).map(type => {
          const cfg = LEADERBOARD_CONFIG[type];
          return (
            <button
              key={type}
              onClick={() => setSelectedTab(type)}
              className={`p-4 rounded-lg transition-all ${
                selectedTab === type
                  ? 'bg-gray-700 ring-2 ring-cyan-400'
                  : 'bg-gray-800 hover:bg-gray-700'
              }`}
            >
              <div className="text-3xl mb-2">{cfg.icon}</div>
              <div className="text-white font-semibold">{cfg.name}</div>
              <div className="text-gray-400 text-sm mt-1">
                {leaderboards[type]?.[0]?.playerName || '-'}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <span className="text-2xl">{config.icon}</span>
            {config.name}
          </h2>

          {currentData.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-400 text-lg">暂无排行数据</p>
              <p className="text-gray-500 text-sm mt-2">数据将在游戏运行后自动更新</p>
            </div>
          ) : (
            <div className="space-y-3">
              {currentData.map((entry, index) => (
                <div
                  key={entry.playerId}
                  className={`flex items-center p-4 rounded-lg transition-all ${
                    entry.playerId === player?.id
                      ? 'bg-cyan-900/50 border border-cyan-500'
                      : 'bg-gray-700 hover:bg-gray-600'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg mr-4 ${getRankStyle(entry.rank)}`}>
                    {index < 3 ? getRankIcon(entry.rank) : entry.rank}
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-white font-semibold text-lg">
                        {entry.playerName}
                        {entry.playerId === player?.id && (
                          <span className="text-xs bg-cyan-600 px-2 py-0.5 rounded">我</span>
                        )}
                      </p>
                      {entry.allianceName && (
                        <span className="text-xs bg-gray-600 px-2 py-0.5 rounded text-gray-300">
                          {entry.allianceName}
                        </span>
                      )}
                    </div>
                    <div className="w-full bg-gray-600 rounded-full h-2 mt-2">
                      <div
                        className={`bg-gradient-to-r ${config.color} h-2 rounded-full transition-all`}
                        style={{ width: `${Math.min((entry.value / (currentData[0]?.value || 1)) * 100, 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-right ml-4">
                    <p className={`text-2xl font-bold bg-gradient-to-r ${config.color} bg-clip-text text-transparent`}>
                      {entry.value.toLocaleString()}
                    </p>
                    <p className="text-gray-400 text-sm">{config.unit}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold text-white mb-4">冠军墙</h3>
            <div className="space-y-4">
              {(Object.keys(LEADERBOARD_CONFIG) as LeaderboardType[]).map(type => {
                const cfg = LEADERBOARD_CONFIG[type];
                const top = leaderboards[type]?.[0];
                return (
                  <div key={type} className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full bg-gradient-to-r ${cfg.color} flex items-center justify-center text-xl`}>
                      {cfg.icon}
                    </div>
                    <div className="flex-1">
                      <p className="text-gray-400 text-sm">{cfg.name}</p>
                      <p className="text-white font-semibold">
                        {top?.playerName || '虚位以待'}
                      </p>
                    </div>
                    {top && (
                      <span className="text-yellow-400">👑</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold text-white mb-4">排行说明</h3>
            <ul className="space-y-3 text-gray-400 text-sm">
              <li className="flex items-start gap-2">
                <span className="text-red-400">⚔️</span>
                <div>
                  <p className="text-white font-medium">战斗力</p>
                  <p>根据所有舰队的总战力计算</p>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-yellow-400">💰</span>
                <div>
                  <p className="text-white font-medium">财富</p>
                  <p>根据资源总量和市场估值计算</p>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400">🏠</span>
                <div>
                  <p className="text-white font-medium">殖民地</p>
                  <p>根据殖民地数量和总效率计算</p>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-400">🔬</span>
                <div>
                  <p className="text-white font-medium">科技</p>
                  <p>根据所有科技树的总等级计算</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="bg-gray-800 rounded-lg p-6">
            <h3 className="text-xl font-bold text-white mb-4">更新时间</h3>
            <p className="text-gray-400">排行榜每小时自动更新</p>
            <p className="text-cyan-400 font-mono mt-2">
              {new Date().toLocaleString('zh-CN')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
