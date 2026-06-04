import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useGameStore } from './store';
import { socketClient } from './socket';
import LoginPage from './pages/LoginPage';
import Layout from './components/Layout';
import ColonyPage from './pages/ColonyPage';
import FleetPage from './pages/FleetPage';
import MarketPage from './pages/MarketPage';
import AlliancePage from './pages/AlliancePage';
import TechPage from './pages/TechPage';
import LeaderboardPage from './pages/LeaderboardPage';
import QuestPage from './pages/QuestPage';
import TradePage from './pages/TradePage';

function App() {
  const { isAuthenticated, token, setPlayer, setGameTime, setMarketPrices, addAnnouncement } = useGameStore();

  useEffect(() => {
    if (isAuthenticated && token) {
      const socket = socketClient.connect(token);

      socket.emit('game:getState');

      socket.on('game:state:response', (data: any) => {
        if (data.success) {
          setPlayer(data.player);
          setGameTime(data.gameTime);
          setMarketPrices(data.marketPrices);
        }
      });

      socket.on('player:update', (data: any) => {
        setPlayer(data.player);
      });

      socket.on('game:time:update', (data: any) => {
        setGameTime(data.gameTime);
      });

      socket.on('market:prices:update', (data: any) => {
        setMarketPrices(data);
      });

      socket.on('announcement:new', (data: any) => {
        addAnnouncement(data);
      });

      return () => {
        socketClient.disconnect();
      };
    }
  }, [isAuthenticated, token, setPlayer, setGameTime, setMarketPrices, addAnnouncement]);

  return (
    <Routes>
      <Route path="/login" element={!isAuthenticated ? <LoginPage /> : <Navigate to="/colony" replace />} />
      <Route path="/" element={isAuthenticated ? <Layout /> : <Navigate to="/login" replace />}>
        <Route index element={<Navigate to="/colony" replace />} />
        <Route path="colony" element={<ColonyPage />} />
        <Route path="fleet" element={<FleetPage />} />
        <Route path="market" element={<MarketPage />} />
        <Route path="alliance" element={<AlliancePage />} />
        <Route path="tech" element={<TechPage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="quest" element={<QuestPage />} />
        <Route path="trade" element={<TradePage />} />
      </Route>
    </Routes>
  );
}

export default App;
