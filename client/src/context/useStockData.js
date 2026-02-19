import { useContext } from 'react';
import { StockDataContext } from './stockDataContextValue';

export function useStockData() {
  const context = useContext(StockDataContext);
  if (!context) {
    throw new Error('useStockData must be used within a StockDataProvider');
  }

  return context;
}

