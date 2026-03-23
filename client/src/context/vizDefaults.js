export const defaultVizOptions = {
  layout: {
    background: { color: '#0b1020' },
    textColor: '#d1d4dc',
  },
  grid: {
    vertLines: { color: 'rgba(255,255,255,0.05)' },
    horzLines: { color: 'rgba(255,255,255,0.05)' },
  },
  crosshair: {
    vertLine: { color: 'rgba(255,255,255,0.08)' },
    horzLine: { color: 'rgba(255,255,255,0.08)' },
  },
  candlestick: {
    upColor: '#22c55e',
    downColor: '#ef4444',
    borderVisible: false,
    wickUpColor: '#22c55e',
    wickDownColor: '#ef4444',
  },
  baseline: {
    baseValue: { type: 'price', price: 100 },
    topLineColor: '#22c55e',
    topFillColor1: 'rgba(34,197,94,0.4)',
    topFillColor2: 'rgba(34,197,94,0.05)',
    bottomLineColor: '#ef4444',
    bottomFillColor1: 'rgba(239,68,68,0.4)',
    bottomFillColor2: 'rgba(239,68,68,0.05)',
  },
};

export default defaultVizOptions;
