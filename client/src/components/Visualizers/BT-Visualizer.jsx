import { useEffect, useRef } from 'react';
import {
    createChart,
    CandlestickSeries,
} from 'lightweight-charts';
import { useVizOptions } from '../../context/vizContext';

export default function BTViz( { data } ) {
    const containerRef = useRef(null);
    const candlesRef = useRef(null);
    const chartRef = useRef(null);
    const { vizOptions = {} } = useVizOptions();

    useEffect(() => {
        if (!containerRef.current) return;
        const { clientWidth, clientHeight } = containerRef.current;

        // Chart Creation
        const chart = createChart(containerRef.current, {
            height: Math.max(clientHeight || 500, 200),
            width: Math.max(clientWidth || 800, 1),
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

        if (data) {
            candlesRef.current.setData(data);
        }

        chart.timeScale().fitContent();
        chartRef.current = chart;
        
        let resizeObserver;
        if (typeof ResizeObserver !== 'undefined') {
            resizeObserver = new ResizeObserver(() => {
                if (!containerRef.current || !chartRef.current) return;
                const cw = containerRef.current.clientWidth;
                const ch = containerRef.current.clientHeight;
                chartRef.current.resize(Math.max(cw, 1), Math.max(ch, 200));
            });
            resizeObserver.observe(containerRef.current);
        }

        return () => {
            if (resizeObserver && containerRef.current) resizeObserver.disconnect();
            chart.remove();
            chartRef.current = null;
        };
    }, [data, vizOptions]);

    return (
        <div
            ref={containerRef}
            style={{ width: '100%', height: 'min(500px, 60vh)', minHeight: '260px' }}
        />
    );
}
