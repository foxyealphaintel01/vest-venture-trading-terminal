import { useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Header } from '@/components/Header';
import { Navigation, type PageId } from '@/components/Navigation';
import { MarketPage } from '@/pages/MarketPage';
import { OptionChainPage } from '@/pages/OptionChainPage';
import { OIPage } from '@/pages/OIPage';
import { PCRPage } from '@/pages/PCRPage';
import { MaxPainPage } from '@/pages/MaxPainPage';
import { FIIDIIPage } from '@/pages/FIIDIIPage';
import { NewsPage } from '@/pages/NewsPage';
import { StockSearchPage } from '@/pages/StockSearchPage';
import { SystemStatusPage } from '@/pages/SystemStatusPage';
import { useMarketData } from '@/hooks/useMarketData';

function App() {
  const [activePage, setActivePage] = useState<PageId>('MARKET');
  const [refreshing, setRefreshing] = useState(false);
  const { manualRefresh } = useMarketData();

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await manualRefresh();
    setTimeout(() => setRefreshing(false), 1000);
  }, [manualRefresh]);

  const renderPage = () => {
    switch (activePage) {
      case 'MARKET': return <MarketPage />;
      case 'OPTION CHAIN': return <OptionChainPage />;
      case 'OI': return <OIPage />;
      case 'PCR': return <PCRPage />;
      case 'MAX PAIN': return <MaxPainPage />;
      case 'FII/DII': return <FIIDIIPage />;
      case 'NEWS': return <NewsPage />;
      case 'STOCK SEARCH': return <StockSearchPage />;
      case 'SYSTEM STATUS': return <SystemStatusPage />;
      default: return <MarketPage />;
    }
  };

  return (
    <div className="min-h-screen bg-bg-primary text-slate-200">
      <Header onRefresh={handleRefresh} refreshing={refreshing} />

      {/* Desktop nav bar */}
      <div className="hidden lg:block border-b border-border bg-bg-secondary/30">
        <div className="px-6 py-2">
          <Navigation activePage={activePage} onNavigate={setActivePage} />
        </div>
      </div>

      {/* Main content */}
      <main className="px-4 lg:px-6 py-4 pb-20 lg:pb-6 max-w-[1600px] mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile nav (rendered by Navigation component) */}
      <Navigation activePage={activePage} onNavigate={setActivePage} />
    </div>
  );
}

export default App;
