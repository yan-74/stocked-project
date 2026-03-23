import { useEffect, useRef } from 'react';
import {
    createChart,
    CandlestickSeries,
} from 'lightweight-charts';
import { useVizOptions } from '../../context/vizOptionsContext';

export default function BTViz( { data } ) {
    const containerRef = useRef(null);
    const candlesRef = useRef(null);
    const { vizOptions = {} } = useVizOptions();

    useEffect(() => {
        // Chart Creation
        const chart = createChart(containerRef.current, {
        height: 500,
        width: 800,
        layout: vizOptions.layout || { background: { color: '#0b1020' }, textColor: '#d1d4dc' },
        grid: vizOptions.grid || { vertLines: { color: 'rgba(255,255,255,0.05)' }, horzLines: { color: 'rgba(255,255,255,0.05)' } },
        });

        if (vizOptions.crosshair) {
            chart.applyOptions({ crosshair: vizOptions.crosshair });
        }

        // Candles - users can modify colours as P2
        candlesRef.current = chart.addSeries(CandlestickSeries, vizOptions.candlestick || {
            upColor: '#22c55e',
            downColor: '#ef4444',
            borderVisible: false,
            wickUpColor: '#22c55e',
            wickDownColor: '#ef4444',
        });


        candlesRef.current.setData(data);

        chart.timeScale().fitContent();
        
        return () => chart.remove();
    }, [data, vizOptions]);

    return (
        <div
        ref={containerRef}
        style={{ width: '100%', height: '500px' }}
        />
    );
}
