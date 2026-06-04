import { useState, useEffect } from 'react';
import { useGameStore } from '../store';
import { socketClient } from '../socket';
import { PlayerTradeOffer } from '../types';

export default function TradePage() {
  const { player, setPlayer, marketPrices } = useGameStore();
  const [activeTab, setActiveTab] = useState<'list' | 'sell'>('list');
  const [offers, setOffers] = useState<PlayerTradeOffer[]>([]);
  const [offerType, setOfferType] = useState<'immigrantSlot' | 'shipBlueprint'>('immigrantSlot');
  const [itemName, setItemName] = useState('');
  const [price, setPrice] = useState('');
  const [priceSuggestion, setPriceSuggestion] = useState<{ min: number; max: number; recommended: number } | null>(null);

  const BLUEPRINTS = [
    { name: '侦察舰图纸', basePrice: 500 },
    { name: '货舰图纸', basePrice: 1500 },
    { name: '战列舰图纸', basePrice: 3000 },
    { name: '航母图纸', basePrice: 8000 },
  ];

  useEffect(() => {
    socketClient.emit('trade:getOffers');

    const handleOffersResponse = (data: { offers: PlayerTradeOffer[] }) => {
      setOffers(data.offers);
    };

    const handleCreateResponse = (data: any) => {
      if (data.success) {
        alert('交易挂单成功！');
        setItemName('');
        setPrice('');
        socketClient.emit('trade:getOffers');
      } else {
        alert(data.message || '挂单失败');
      }
    };

    const handleAcceptResponse = (data: any) => {
      if (data.success) {
        alert(data.message || '交易成功！');
        socketClient.emit('trade:getOffers');
      } else {
        alert(data.message || '交易失败');
      }
    };

    socketClient.on('trade:offers:response', handleOffersResponse);
    socketClient.on('trade:createOffer:response', handleCreateResponse);
    socketClient.on('trade:acceptOffer:response', handleAcceptResponse);

    return () => {
      socketClient.off('trade:offers:response', handleOffersResponse);
      socketClient.off('trade:createOffer:response', handleCreateResponse);
      socketClient.off('trade:acceptOffer:response', handleAcceptResponse);
    };
  }, []);

  useEffect(() => {
    if (offerType === 'immigrantSlot') {
      const basePrice = 100;
      const marketMultiplier = (marketPrices.energy + marketPrices.metal + marketPrices.crystal) / 3;
      setPriceSuggestion({
        min: Math.round(basePrice * 0.8 * marketMultiplier),
        max: Math.round(basePrice * 1.5 * marketMultiplier),
        recommended: Math.round(basePrice * marketMultiplier)
      });
    } else if (itemName) {
      const blueprint = BLUEPRINTS.find(b => b.name === itemName);
      if (blueprint) {
        const marketMultiplier = (marketPrices.energy + marketPrices.metal + marketPrices.crystal) / 3;
        setPriceSuggestion({
          min: Math.round(blueprint.basePrice * 0.8 * marketMultiplier),
          max: Math.round(blueprint.basePrice * 1.5 * marketMultiplier),
          recommended: Math.round(blueprint.basePrice * marketMultiplier)
        });
      }
    } else {
      setPriceSuggestion(null);
    }
  }, [offerType, itemName, marketPrices]);

  const handleCreateOffer = () => {
    if (!itemName.trim()) {
      alert('请选择或输入物品名称');
      return;
    }
    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum <= 0) {
      alert('请输入有效价格');
      return;
    }

    socketClient.emit('trade:createOffer', {
      type: offerType,
      itemName: itemName.trim(),
      price: priceNum
    });
  };

  const handleAcceptOffer = (offerId: string) => {
    if (confirm('确定要购买这个物品吗？')) {
      socketClient.emit('trade:acceptOffer', { offerId });
    }
  };

  const myOffers = offers.filter(o => o.sellerId === player?.id);
  const otherOffers = offers.filter(o => o.sellerId !== player?.id);

  const getTypeIcon = (type: string) => {
    return type === 'immigrantSlot' ? '👥' : '📋';
  };

  const getTypeName = (type: string) => {
    return type === 'immigrantSlot' ? '移民名额' : '舰船图纸';
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-white">玩家交易</h1>
        <div className="flex gap-4 bg-gray-800 rounded-lg px-4 py-2">
          <span className="text-yellow-400">⚡ {marketPrices.energy.toFixed(2)}</span>
          <span className="text-orange-400">⚙ {marketPrices.metal.toFixed(2)}</span>
          <span className="text-cyan-400">💎 {marketPrices.crystal.toFixed(2)}</span>
        </div>
      </div>

      <div className="flex gap-4 mb-6">
        <button
          onClick={() => setActiveTab('list')}
          className={`px-6 py-2 rounded-lg font-medium transition ${
            activeTab === 'list'
              ? 'bg-cyan-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          交易市场
        </button>
        <button
          onClick={() => setActiveTab('sell')}
          className={`px-6 py-2 rounded-lg font-medium transition ${
            activeTab === 'sell'
              ? 'bg-cyan-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          出售物品
        </button>
      </div>

      {activeTab === 'list' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-gray-800 rounded-lg p-6">
              <h2 className="text-xl font-bold text-white mb-4">可交易物品</h2>

              {otherOffers.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-400">暂无在售物品</p>
                  <p className="text-gray-500 text-sm mt-2">成为第一个出售物品的玩家吧！</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {otherOffers.map(offer => (
                    <div
                      key={offer.id}
                      className="bg-gray-700 rounded-lg p-4 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-4">
                        <div className="text-3xl">{getTypeIcon(offer.type)}</div>
                        <div>
                          <p className="text-white font-semibold">{offer.itemName}</p>
                          <p className="text-gray-400 text-sm">
                            {getTypeName(offer.type)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-yellow-400 font-bold text-xl">
                          {offer.price.toLocaleString()} 信用点
                        </p>
                        <button
                          onClick={() => handleAcceptOffer(offer.id)}
                          className="mt-2 px-4 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-sm transition"
                        >
                          购买
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {myOffers.length > 0 && (
              <div className="bg-gray-800 rounded-lg p-6">
                <h3 className="text-lg font-bold text-white mb-4">我的挂单</h3>
                <div className="space-y-2">
                  {myOffers.map(offer => (
                    <div
                      key={offer.id}
                      className="bg-gray-700 rounded-lg p-3 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{getTypeIcon(offer.type)}</span>
                        <span className="text-white">{offer.itemName}</span>
                      </div>
                      <span className="text-yellow-400 font-bold">
                        {offer.price.toLocaleString()} 信用点
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-xl font-bold text-white mb-4">价格建议</h3>
              <div className="space-y-3 text-gray-400 text-sm">
                <p>当前市场价格会根据以下因素动态调整:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>能源价格: <span className="text-yellow-400">{marketPrices.energy.toFixed(2)}</span></li>
                  <li>金属价格: <span className="text-orange-400">{marketPrices.metal.toFixed(2)}</span></li>
                  <li>晶体价格: <span className="text-cyan-400">{marketPrices.crystal.toFixed(2)}</span></li>
                </ul>
              </div>
              <div className="mt-4 p-3 bg-gray-700 rounded-lg">
                <p className="text-gray-300 text-sm">综合市场指数</p>
                <p className="text-2xl font-bold text-white">
                  {((marketPrices.energy + marketPrices.metal + marketPrices.crystal) / 3).toFixed(2)}
                </p>
              </div>
            </div>

            <div className="bg-gradient-to-br from-purple-900 to-blue-900 rounded-lg p-6">
              <h3 className="text-xl font-bold text-white mb-3">⚠️ 经济动荡</h3>
              <p className="text-gray-300 text-sm">
                当大量玩家交易过于频繁时，可能触发经济动荡事件，导致市场价格剧烈波动。
              </p>
              <div className="mt-3 flex items-center gap-2">
                <div className="flex-1 bg-gray-700 rounded-full h-2">
                  <div className="bg-red-500 h-2 rounded-full" style={{ width: '35%' }} />
                </div>
                <span className="text-red-400 text-sm">35%</span>
              </div>
              <p className="text-gray-400 text-xs mt-2">当前动荡风险: 中等</p>
            </div>

            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-xl font-bold text-white mb-4">交易提示</h3>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li className="flex items-start gap-2">
                  <span className="text-cyan-400">•</span>
                  移民名额可用于增加殖民地人口上限
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-cyan-400">•</span>
                  舰船图纸可用于建造高级舰船
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-cyan-400">•</span>
                  交易成功后物品即时到账
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-cyan-400">•</span>
                  大额交易可能触发全服公告
                </li>
              </ul>
            </div>
          </div>
        </div>
        )}

      {activeTab === 'sell' && (
        <div className="max-w-2xl mx-auto">
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold text-white mb-6">出售物品</h2>

            <div className="space-y-6">
              <div>
                <label className="block text-gray-300 mb-3">物品类型</label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => { setOfferType('immigrantSlot'); setItemName('移民名额'); }}
                    className={`p-4 rounded-lg border-2 transition-all text-left ${
                      offerType === 'immigrantSlot'
                        ? 'border-cyan-500 bg-gray-700'
                        : 'border-gray-600 bg-gray-750 hover:border-gray-500'
                    }`}
                  >
                    <div className="text-3xl mb-2">👥</div>
                    <div className="text-white font-semibold">移民名额</div>
                    <div className="text-gray-400 text-sm mt-1">增加殖民地人口上限</div>
                  </button>
                  <button
                    onClick={() => { setOfferType('shipBlueprint'); setItemName(''); }}
                    className={`p-4 rounded-lg border-2 transition-all text-left ${
                      offerType === 'shipBlueprint'
                        ? 'border-cyan-500 bg-gray-700'
                        : 'border-gray-600 bg-gray-750 hover:border-gray-500'
                    }`}
                  >
                    <div className="text-3xl mb-2">📋</div>
                    <div className="text-white font-semibold">舰船图纸</div>
                    <div className="text-gray-400 text-sm mt-1">建造高级舰船的蓝图</div>
                  </button>
                </div>
              </div>

              {offerType === 'shipBlueprint' && (
                <div>
                  <label className="block text-gray-300 mb-2">选择图纸</label>
                  <div className="grid grid-cols-2 gap-3">
                    {BLUEPRINTS.map(bp => (
                      <button
                        key={bp.name}
                        onClick={() => setItemName(bp.name)}
                        className={`p-3 rounded-lg border-2 transition-all text-left ${
                          itemName === bp.name
                            ? 'border-cyan-500 bg-gray-700'
                            : 'border-gray-600 bg-gray-750 hover:border-gray-500'
                        }`}
                      >
                        <p className="text-white font-medium">{bp.name}</p>
                        <p className="text-gray-400 text-sm">基准价: {bp.basePrice}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-gray-300 mb-2">物品名称</label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={offerType === 'immigrantSlot' ? '移民名额' : '请选择或输入图纸名称'}
                  disabled={offerType === 'immigrantSlot'}
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-2">售价 (信用点)</label>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="请输入售价"
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              {priceSuggestion && (
                <div className="bg-gray-700 rounded-lg p-4">
                  <p className="text-gray-300 text-sm mb-2">价格建议</p>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-gray-400 text-xs">最低价</p>
                      <p className="text-green-400 font-bold">{priceSuggestion.min}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">推荐价</p>
                      <p className="text-cyan-400 font-bold">{priceSuggestion.recommended}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">最高价</p>
                      <p className="text-red-400 font-bold">{priceSuggestion.max}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setPrice(priceSuggestion.recommended.toString())}
                    className="w-full mt-3 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded text-sm transition"
                  >
                    使用推荐价格
                  </button>
                </div>
              )}

              <button
                onClick={handleCreateOffer}
                className="w-full py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-lg font-semibold transition"
              >
                挂单出售
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
