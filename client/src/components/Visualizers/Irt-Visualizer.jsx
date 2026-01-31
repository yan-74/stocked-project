import { useEffect, useRef } from 'react';
import {
  createChart,
  CandlestickSeries,
} from 'lightweight-charts';

export default function IrtViz() {
    const containerRef = useRef(null);
    const candlesRef = useRef(null);
    
    // Gets a single candle from finnhub API and adds to chart
    async function addSingleCandle() {
        const apiKey = import.meta.env.VITE_FINNHUB_API_KEY;
        const url = `https://finnhub.io/api/v1/quote?symbol=AAPL&token=${apiKey}`;
        const res = await fetch(url);
        console.log(res);
        console.log(url);

        if (!res.ok) return;

        const data = await res.json();
        console.log(data);
        console.log(res);

        candlesRef.current.update({
            time: data.t,
            open: data.o,
            high: data.h,
            low: data.l,
            close: data.c,
        });
    }

    useEffect(() => {
        // Chart Creation
        const chart = createChart(containerRef.current, {
        height: 500,
        width: 800,
        layout: {
            background: { color: '#0b1020' },
            textColor: '#d1d4dc',
        },
        grid: {
            vertLines: { color: 'rgba(255,255,255,0.05)' },
            horzLines: { color: 'rgba(255,255,255,0.05)' },
        }
        });

        // Candles - users can modify colours as P2
        candlesRef.current = chart.addSeries(CandlestickSeries, {
            upColor: '#22c55e',
            downColor: '#ef4444',
            borderVisible: false,
            wickUpColor: '#22c55e',
            wickDownColor: '#ef4444',
        });


        candlesRef.current.setData([
            { time: '2018-12-22', open: 75.16, high: 82.84, low: 36.16, close: 45.72 },
            { time: '2018-12-23', open: 45.12, high: 53.90, low: 45.12, close: 48.09 },
            { time: '2018-12-24', open: 60.71, high: 60.71, low: 53.39, close: 59.29 },
            { time: '2018-12-25', open: 68.26, high: 68.26, low: 59.04, close: 60.50 },
            { time: '2018-12-26', open: 67.71, high: 105.85, low: 66.67, close: 91.04 },
            { time: '2018-12-27', open: 91.04, high: 121.40, low: 82.70, close: 111.40 },
            { time: '2018-12-28', open: 111.51, high: 142.83, low: 103.34, close: 131.25 },
            { time: '2018-12-29', open: 131.33, high: 151.17, low: 77.68, close: 96.43 },
            { time: '2018-12-30', open: 106.33, high: 110.20, low: 90.39, close: 98.10 },
            { time: '2018-12-31', open: 109.87, high: 114.69, low: 85.66, close: 111.26 },
        ]);

        chart.timeScale().fitContent();
        const interval = setInterval(addSingleCandle, 5000);
        
        return () => {
            clearInterval(interval);
            chart.remove();
        };
    }, []);

    return (
        <div
        ref={containerRef}
        style={{ width: '100%', height: '500px' }}
        />
    );
}