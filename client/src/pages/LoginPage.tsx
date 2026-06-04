import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../store';
import { socketClient } from '../socket';

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const { setAuth } = useGameStore();
  const navigate = useNavigate();

  useEffect(() => {
    const socket = socketClient.connect();

    socket.on('auth:login:response', (data: any) => {
      setLoading(false);
      if (data.success) {
        setAuth(data.user, data.player, data.token);
        navigate('/colony');
      } else {
        setError(data.message || '登录失败');
      }
    });

    socket.on('auth:register:response', (data: any) => {
      setLoading(false);
      if (data.success) {
        setAuth(data.user, data.player, data.token);
        navigate('/colony');
      } else {
        setError(data.message || '注册失败');
      }
    });

    return () => {
      socket.off('auth:login:response');
      socket.off('auth:register:response');
    };
  }, [setAuth, navigate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (isLogin) {
      socketClient.emit('auth:login', { username, password });
    } else {
      socketClient.emit('auth:register', { username, email, password });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-grid p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-blue-400 text-shadow mb-2">
            🌌 太空殖民
          </h1>
          <p className="text-gray-400">星际贸易系统</p>
        </div>

        <div className="bg-space-800/80 backdrop-blur rounded-2xl p-8 shadow-2xl border border-space-600">
          <div className="flex mb-6 bg-space-900 rounded-lg p-1">
            <button
              className={`flex-1 py-2 rounded-md transition-all ${isLogin ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
              onClick={() => setIsLogin(true)}
            >
              登录
            </button>
            <button
              className={`flex-1 py-2 rounded-md transition-all ${!isLogin ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
              onClick={() => setIsLogin(false)}
            >
              注册
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-900/50 border border-red-500 text-red-300 px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                用户名
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 bg-space-900 border border-space-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-white placeholder-gray-500"
                placeholder="请输入用户名"
                required
              />
            </div>

            {!isLogin && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  邮箱
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-space-900 border border-space-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-white placeholder-gray-500"
                  placeholder="请输入邮箱"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                密码
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-space-900 border border-space-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-white placeholder-gray-500"
                placeholder="请输入密码"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 text-white font-semibold rounded-lg transition-all glow"
            >
              {loading ? '处理中...' : isLogin ? '登 录' : '注 册'}
            </button>
          </form>
        </div>

        <p className="text-center text-gray-500 text-sm mt-6">
          探索宇宙，建立你的星际帝国
        </p>
      </div>
    </div>
  );
}
