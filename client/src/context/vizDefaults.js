export const defaultVizOptions = {
  layout: {
    background: { color: '#0b1020' },
    textColor: '#d1d4dc',
  },
  grid: {
    vertLines: { color: '#ffffff0d' },
    horzLines: { color: '#ffffff0d' },
  },
  crosshair: {
    mode: 1,
    vertLine: {
      color: '#9598a1',
      width: 1,
      style: 3,
      visible: true,
      labelVisible: true,
    },
    horzLine: {
      color: '#9598a1',
      width: 1,
      style: 3,
      visible: true,
      labelVisible: true,
    },
  },
  candlestick: {
    upColor: '#22c55e',
    downColor: '#ef4444',
    borderVisible: false,
    wickUpColor: '#22c55e',
    wickDownColor: '#ef4444',
  },
  area: {
    lineColor: '#4ade80',
    topColor: '#4ade80',
    bottomColor: '#11253b',
    lineWidth: 2,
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
