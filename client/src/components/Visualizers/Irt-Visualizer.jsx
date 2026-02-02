import { useEffect, useRef } from 'react';
import {
  createChart,
  CandlestickSeries,
} from 'lightweight-charts';

export default function IrtViz({ symbol = 'AAPL' }) {
    const containerRef = useRef(null);
    const candlesRef = useRef(null);
    

    useEffect(() => {
        // Gets a single candle from finnhub API and adds to chart
        async function addSingleCandle() {
            const res = await fetch(`/api/stock/${symbol}`);
            console.log(`Fetching data for ${symbol} from /api/stocks/${symbol}`);
            if (!res.ok) return;
            console.log(res);

            const data = await res.json();
            candlesRef.current.update({
                time: data.t,
                open: data.o,
                high: data.o,
                low: data.c,
                close: data.c,
            });
            console.log(`Added candle for ${symbol} at time ${data.t}, data o: ${data.o}, h: ${data.h}, l: ${data.l}, c: ${data.c}`);
        }

        addSingleCandle();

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


        candlesRef.current.setData([]);

        chart.timeScale().fitContent();
        const interval = setInterval(addSingleCandle, 10000);
        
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