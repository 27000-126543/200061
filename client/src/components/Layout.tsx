import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useGameStore } from '../store';
import { socketClient } from '../socket';

const navItems = [
  { path: '/colony', icon: '🏠', label: '殖民地' },
  { path: '/fleet', icon: '🚀', label: '舰队' },
  { path: '/market', icon: '📊', label: '市场' },
  { path: '/alliance', icon: '🤝', label: '联盟' },
  { path: '/tech', icon: '🔬', label: '科技' },
  { path: '/quest', icon: '⚔️', label: '任务' },
  { path: '/trade', icon: '💱', label: '交易' },
  { path: '/leaderboard', icon: '🏆', label: '排行榜' },
];

export default function Layout() {
  const { user, player, gameTime, marketPrices, announcements, logout } = useGameStore();
  const navigate = useNavigate();
  const [showAnnouncements, setShowAnnouncements] = useState(true);

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toFixed(0);
  };

  const handleLogout = () => {
    socketClient.emit('auth:logout');
    socketClient.disconnect();
    logout();
    navigate('/login');
  };

  const handleExportReport = () => {
    socketClient.emit('report:generate');
    socketClient.on('report:generate:response', (data: any) => {
      if (data.success) {
        window.open(data.downloadUrl, '_blank');
      }
      socketClient.off('report:generate:response');
    });
  };

  return (
    <div className="min-h-screen flex">
      <aside className="w-64 bg-space-900/90 backdrop-blur border-r border-space-700 flex flex-col">
        <div className="p-6 border-b border-space-700">
          <h1 className="text-xl font-bold text-blue-400 text-shadow">🌌 太空殖民</h1>
          <p className="text-xs text-gray-500 mt-1">游戏时间: {gameTime}h</p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                    : 'text-gray-400 hover:bg-space-700 hover:text-white'
                }`
              }
            >
              <span className="text-lg">{item.icon}</span>
              <span className="font-medium">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-space-700 space-y-2">
          <button
            onClick={handleExportReport}
            className="w-full py-2 px-4 bg-space-700 hover:bg-space-600 text-gray-300 rounded-lg text-sm transition-all"
          >
            📄 导出PDF报告
          </button>
          <button
            onClick={handleLogout}
            className="w-full py-2 px-4 bg-red-900/50 hover:bg-red-800 text-red-300 rounded-lg text-sm transition-all"
          >
            退出登录
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-space-800/90 backdrop-blur border-b border-space-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">欢迎回来, {user?.username}</h2>
              <p className="text-sm text-gray-400">殖民者: {player?.name}</p>
            </div>

            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="text-yellow-400">⚡</span>
                <span className="text-sm">
                  <span className="text-yellow-400 font-semibold">{formatNumber(player?.resources.energy || 0)}</span>
                  <span className="text-gray-500 ml-1">({marketPrices.energy?.toFixed(2)}¥)</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-amber-600">⛏</span>
                <span className="text-sm">
                  <span className="text-amber-500 font-semibold">{formatNumber(player?.resources.metal || 0)}</span>
                  <span className="text-gray-500 ml-1">({marketPrices.metal?.toFixed(2)}¥)</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-cyan-400">💎</span>
                <span className="text-sm">
                  <span className="text-cyan-400 font-semibold">{formatNumber(player?.resources.crystal || 0)}</span>
                  <span className="text-gray-500 ml-1">({marketPrices.crystal?.toFixed(2)}¥)</span>
                </span>
              </div>
            </div>
          </div>
        </header>

        {showAnnouncements && announcements.length > 0 && (
          <div className="bg-space-800/60 border-b border-space-700 px-6 py-2">
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-gray-400">📢 公告:</span>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm text-gray-300 truncate">
                  {announcements[0]?.message}
                </p>
              </div>
              <button
                onClick={() => setShowAnnouncements(false)}
                className="text-gray-500 hover:text-gray-300 text-sm"
              >
                隐藏
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-auto p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
