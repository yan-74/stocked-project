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
    
    useEffect(() => {
        // Gets a single candle from finnhub API and adds to chart
        async function addPoint() {
            const res = await fetch(`/api/stock/${symbol}`);
            console.log(`Fetching data for ${symbol} from /api/stocks/${symbol}`);
            if (!res.ok) return;
            console.log(res);

            const data = await res.json();
            pointsRef.current.update({
                time: data.t,
                value: data.c,
            });
            lowRef.current.update({
                time: data.t,
                value: data.l,
            });
            console.log(`Added point for ${symbol} at time ${data.t}, data low: ${data.l}, c: ${data.c}`);
        }


        // Chart Creation
        const chart = createChart(containerRef.current, {
            width: 800,
            height: 300,
            layout: {
                background: { color: '#0b1020' },
                textColor: '#d1d4dc',
            },
            grid: {
                vertLines: { color: 'rgba(255,255,255,0.05)' },
                horzLines: { color: 'rgba(255,255,255,0.05)' },
            },
        });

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
        
        return () => {
            clearInterval(interval);
            chart.remove();
        };
    }, [ symbol ]);

    return (
        <div
        ref={containerRef}
        style={{ width: '100%', height: '500px' }}
        />
    );
}