import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { useGameStore } from '../store';
import { socketClient } from '../socket';
import { ResourceType, MarketOrder, KLineData } from '../types';

const RESOURCES: ResourceType[] = ['energy', 'metal', 'crystal'];

const RESOURCE_CONFIG: Record<ResourceType, { name: string; icon: string; color: string }> = {
  energy: { name: '能源', icon: '⚡', color: '#fbbf24' },
  metal: { name: '金属', icon: '⛏', color: '#cd7f32' },
  crystal: { name: '晶体', icon: '💎', color: '#00ced1' }
};

export default function MarketPage() {
  const { player, setPlayer, marketPrices } = useGameStore();
  const [selectedResource, setSelectedResource] = useState<ResourceType>('metal');
  const [orderType, setOrderType] = useState<'buy' | 'sell'>('sell');
  const [orderAmount, setOrderAmount] = useState('');
  const [orderPrice, setOrderPrice] = useState('');
  const [klineData, setKlineData] = useState<KLineData[]>([]);
  const [buyOrders, setBuyOrders] = useState<MarketOrder[]>([]);
  const [sellOrders, setSellOrders] = useState<MarketOrder[]>([]);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadMarketData();

    socketClient.on('market:prices:response', (data: any) => {
      // 价格更新已通过 store 处理
    });

    socketClient.on('market:kline:response', (data: any) => {
      if (data.resourceType === selectedResource) {
        setKlineData(data.data.map((d: any) => ({
          ...d,
          time: new Date(d.timestamp).toLocaleTimeString()
        })));
      }
    });

    socketClient.on('market:orders:response', (data: any) => {
      setBuyOrders(data.buyOrders.slice(0, 10));
      setSellOrders(data.sellOrders.slice(0, 10));
    });

    socketClient.on('market:placeOrder:response', (data: any) => {
      if (data.success) {
        setMessage({ type: 'success', text: '挂单成功！' });
        setPlayer({ ...player!, ...data.player });
        loadMarketData();
        setOrderAmount('');
        setOrderPrice('');
      } else {
        setMessage({ type: 'error', text: data.message || '挂单失败' });
      }
      setTimeout(() => setMessage(null), 3000);
    });

    return () => {
      socketClient.off('market:prices:response');
      socketClient.off('market:kline:response');
      socketClient.off('market:orders:response');
      socketClient.off('market:placeOrder:response');
    };
  }, [selectedResource, player, setPlayer]);

  const loadMarketData = () => {
    socketClient.emit('market:getKLineData', { resourceType: selectedResource });
    socketClient.emit('market:getOrders', { resourceType: selectedResource });
  };

  const handlePlaceOrder = () => {
    if (!player) return;
    
    const amount = parseFloat(orderAmount);
    const price = parseFloat(orderPrice);
    
    if (isNaN(amount) || isNaN(price) || amount <= 0 || price <= 0) {
      setMessage({ type: 'error', text: '请输入有效的数量和价格' });
      setTimeout(() => setMessage(null), 3000);
      return;
    }

    socketClient.emit('market:placeOrder', {
      resourceType: selectedResource,
      amount,
      price,
      type: orderType
    });
  };

  const formatChartData = () => {
    return klineData.map(d => ({
      ...d,
      time: new Date(d.timestamp).toLocaleTimeString()
    }));
  };

  if (!player) {
    return <div className="text-center text-gray-400">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">📊 星际市场</h1>
          <p className="text-gray-400">实时交易，把握市场脉搏</p>
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-lg ${
          message.type === 'success' ? 'bg-green-900/50 border border-green-500 text-green-300' : 'bg-red-900/50 border border-red-500 text-red-300'
        }`}>
          {message.text}
        </div>
      )}

      <div className="flex gap-2 mb-6">
        {RESOURCES.map((res) => (
          <button
            key={res}
            onClick={() => {
              setSelectedResource(res);
              setOrderPrice(marketPrices[res]?.toFixed(2) || '');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              selectedResource === res
                ? 'bg-blue-600 text-white'
                : 'bg-space-700 text-gray-300 hover:bg-space-600'
            }`}
          >
            <span>{RESOURCE_CONFIG[res].icon}</span>
            <span>{RESOURCE_CONFIG[res].name}</span>
            <span className="text-sm opacity-75">
              {marketPrices[res]?.toFixed(2)}¥
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-space-800 rounded-xl p-6 border border-space-700">
            <h2 className="text-lg font-semibold mb-4">
              {RESOURCE_CONFIG[selectedResource].icon} {RESOURCE_CONFIG[selectedResource].name} 价格走势
            </h2>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={formatChartData()}>
                  <defs>
                    <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={RESOURCE_CONFIG[selectedResource].color} stopOpacity={0.3}/>
                      <stop offset="95%" stopColor={RESOURCE_CONFIG[selectedResource].color} stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="time" 
                    stroke="#64748b" 
                    fontSize={11}
                  />
                  <YAxis 
                    stroke="#64748b" 
                    fontSize={11}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#e2e8f0'
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="close"
                    stroke={RESOURCE_CONFIG[selectedResource].color}
                    strokeWidth={2}
                    fill="url(#colorPrice)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="bg-space-800 rounded-xl p-4 border border-space-700">
              <h3 className="font-semibold mb-3 text-green-400">📈 买单 (买)</h3>
              <div className="space-y-1">
                {buyOrders.length === 0 ? (
                  <p className="text-gray-500 text-sm">暂无买单</p>
                ) : (
                  buyOrders.map((order) => (
                    <div key={order.id} className="flex justify-between items-center py-1 px-2 rounded text-sm hover:bg-space-700">
                      <span className="text-green-400">{order.price.toFixed(2)}</span>
                      <span className="text-gray-300">{order.amount.toFixed(0)}</span>
                      <span className="text-gray-500">{(order.amount * order.price).toFixed(0)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-space-800 rounded-xl p-4 border border-space-700">
              <h3 className="font-semibold mb-3 text-red-400">📉 卖单 (卖)</h3>
              <div className="space-y-1">
                {sellOrders.length === 0 ? (
                  <p className="text-gray-500 text-sm">暂无卖单</p>
                ) : (
                  sellOrders.sort((a, b) => a.price - b.price).map((order) => (
                    <div key={order.id} className="flex justify-between items-center py-1 px-2 rounded text-sm hover:bg-space-700">
                      <span className="text-red-400">{order.price.toFixed(2)}</span>
                      <span className="text-gray-300">{order.amount.toFixed(0)}</span>
                      <span className="text-gray-500">{(order.amount * order.price).toFixed(0)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-4">挂单交易</h3>
            
            <div className="flex mb-4 bg-space-900 rounded-lg p-1">
              <button
                className={`flex-1 py-2 rounded-md transition-all ${
                  orderType === 'buy' ? 'bg-green-600 text-white' : 'text-gray-400 hover:text-white'
                }`}
                onClick={() => setOrderType('buy')}
              >
                买入
              </button>
              <button
                className={`flex-1 py-2 rounded-md transition-all ${
                  orderType === 'sell' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white'
                }`}
                onClick={() => setOrderType('sell')}
              >
                卖出
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  可用 {RESOURCE_CONFIG[selectedResource].name}: 
                  <span className={`ml-2 ${
                    orderType === 'sell' ? 'text-amber-400' : 'text-gray-300'
                  }`}>
                    {orderType === 'sell' 
                      ? player.resources[selectedResource].toFixed(0)
                      : (player.resources.energy / marketPrices[selectedResource] || 0).toFixed(0)
                    }
                  </span>
                </label>
                <input
                  type="number"
                  value={orderAmount}
                  onChange={(e) => setOrderAmount(e.target.value)}
                  placeholder="输入数量"
                  className="w-full px-3 py-2 bg-space-900 border border-space-600 rounded-lg text-white placeholder-gray-500"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  当前价格: {marketPrices[selectedResource]?.toFixed(2)}
                </label>
                <input
                  type="number"
                  value={orderPrice}
                  onChange={(e) => setOrderPrice(e.target.value)}
                  placeholder="输入单价"
                  step="0.01"
                  className="w-full px-3 py-2 bg-space-900 border border-space-600 rounded-lg text-white placeholder-gray-500"
                />
              </div>

              {orderAmount && orderPrice && (
                <div className="p-3 bg-space-900 rounded-lg text-sm">
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-400">总额</span>
                    <span className={orderType === 'buy' ? 'text-red-400' : 'text-green-400'}>
                      {(parseFloat(orderAmount) * parseFloat(orderPrice)).toFixed(2)} 信用点
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">手续费 (10%)</span>
                    <span className="text-yellow-400">
                      {(parseFloat(orderAmount) * parseFloat(orderPrice) * 0.1).toFixed(2)} 能源
                    </span>
                  </div>
                </div>
              )}

              <button
                onClick={handlePlaceOrder}
                className={`w-full py-3 text-white font-semibold rounded-lg transition-all ${
                  orderType === 'buy'
                    ? 'bg-green-600 hover:bg-green-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {orderType === 'buy' ? '买入' : '卖出'} {RESOURCE_CONFIG[selectedResource].name}
              </button>
            </div>
          </div>

          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">我的持仓</h3>
            <div className="space-y-3">
              {RESOURCES.map((res) => (
                <div key={res} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span>{RESOURCE_CONFIG[res].icon}</span>
                    <span>{RESOURCE_CONFIG[res].name}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold" style={{ color: RESOURCE_CONFIG[res].color }}>
                      {player.resources[res].toFixed(0)}
                    </div>
                    <div className="text-xs text-gray-500">
                      ≈ {(player.resources[res] * marketPrices[res]).toFixed(0)} 信用点
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-space-800 rounded-xl p-4 border border-space-700">
            <h3 className="font-semibold mb-3">市场提示</h3>
            <div className="text-sm text-gray-400 space-y-2">
              <p>• 价格随供需关系实时波动</p>
              <p>• 大幅涨跌会触发全服公告</p>
              <p>• 买卖挂单自动撮合</p>
              <p>• 交易收取10%能源手续费</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
