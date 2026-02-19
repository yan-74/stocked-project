import { useState } from 'react';
import IrtVisualizer from '../Visualizers/Irt-Visualizer';
import BuySellForm from '../Trading-Hub/BuySell';
import './Sandbox.css';

const STOCK_OPTIONS = ['AAPL', 'GOOG', 'MSFT', 'NVDA', 'TSLA'];

function Sandbox() {
  const [selectedSymbol, setSelectedSymbol] = useState('GOOG');

  return (
    <section className="sandbox-page">
      <h1 className="sandbox-title">Sandbox</h1>
      <div className="sandbox-card">
        <p className="sandbox-subtitle">Choose a stock to practice trading.</p>

        <div className="sandbox-stock-toggle" role="tablist" aria-label="Stock symbols">
          {STOCK_OPTIONS.map((symbol) => {
            const isActive = symbol === selectedSymbol;
            return (
              <button
                key={symbol}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`sandbox-stock-button${isActive ? ' active' : ''}`}
                onClick={() => setSelectedSymbol(symbol)}
              >
                {symbol}
              </button>
            );
          })}
        </div>

        <p className="sandbox-selected-stock">Trading: {selectedSymbol}</p>

        <div className="sandbox-chart-wrap">
          <IrtVisualizer symbol={selectedSymbol} />
        </div>
        <div className="sandbox-trade-wrap">
          <BuySellForm symbol={selectedSymbol} />
        </div>
      </div>
    </section>
  );
}

export default Sandbox;
