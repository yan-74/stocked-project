import { useEffect, useRef } from 'react';
import {
  createChart,
  BaselineSeries,
  LineSeries
} from 'lightweight-charts';

export default function IrtViz({ symbol = 'AAPL' }) {
    const containerRef = useRef(null);
    const pointsRef = useRef(null);
    const lowRef = useRef(null);
    const chartRef = useRef(null);
    
    useEffect(() => {
        // Gets a single candle from finnhub API and adds to chart
        async function addPoint() {
            const res = await fetch(`/api/stock/${symbol}`);
            if (!res.ok) {
                console.error(`Failed to fetch stock data for ${symbol}: ${res.status}`);
                return;
            }

            const data = await res.json();
            pointsRef.current.update({
                time: data.t,
                value: data.c,
            });
            lowRef.current.update({
                time: data.t,
                value: data.l,
            });
        }


        const container = containerRef.current;
        const { width, height } = container.getBoundingClientRect();

        // Chart Creation
        const chart = createChart(container, {
            width: Math.max(Math.floor(width), 320),
            height: Math.max(Math.floor(height), 320),
            layout: {
                background: { color: '#0b1020' },
                textColor: '#d1d4dc',
            },
            grid: {
                vertLines: { color: 'rgba(255,255,255,0.05)' },
                horzLines: { color: 'rgba(255,255,255,0.05)' },
            },
        });
        chartRef.current = chart;

        const baselineSeries = chart.addSeries(BaselineSeries, {
            baseValue: { type: 'price', price: 100},

            topLineColor: '#22c55e',
            topFillColor1: 'rgba(34,197,94,0.4)',
            topFillColor2: 'rgba(34,197,94,0.05)',

            bottomLineColor: '#ef4444',
            bottomFillColor1: 'rgba(239,68,68,0.4)',
            bottomFillColor2: 'rgba(239,68,68,0.05)',
        });

        pointsRef.current = baselineSeries;

        addPoint();


        // Low price (line)
        const lowSeries = chart.addSeries(LineSeries, {
            color: '#ef4444',
            lineWidth: 2,
        });

        lowRef.current = lowSeries;

        chart.timeScale().fitContent();
        const interval = setInterval(addPoint, 60000);

        const resizeChart = () => {
            if (!containerRef.current || !chartRef.current) {
                return;
            }

            const { width: nextWidth, height: nextHeight } = containerRef.current.getBoundingClientRect();
            chartRef.current.resize(
                Math.max(Math.floor(nextWidth), 320),
                Math.max(Math.floor(nextHeight), 320)
            );
        };

        const rafId = requestAnimationFrame(resizeChart);
        window.addEventListener('resize', resizeChart);
        
        return () => {
            clearInterval(interval);
            cancelAnimationFrame(rafId);
            window.removeEventListener('resize', resizeChart);
            chart.remove();
            chartRef.current = null;
        };
    }, [ symbol ]);

    return (
        <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', minHeight: '320px' }}
        />
    );
}