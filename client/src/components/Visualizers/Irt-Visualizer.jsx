import { useEffect, useRef } from 'react';
import {
    createChart,
    BaselineSeries
} from 'lightweight-charts';
import { useVizOptions } from '../../context/vizOptionsContext';

const DEFAULT_HISTORY_REFRESH_MS = 60 * 1000;
const MIN_CHART_SIZE_PX = 260;

function formatDateTime(epochSeconds) {
    const date = new Date(epochSeconds * 1000);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}/${month}/${day}, ${hours}:${minutes}`;
}

function normalizeHistoryPoints(points) {
    if (!Array.isArray(points)) return [];

    const cleaned = points
        .map((point) => ({
            time: Number(point?.time),
            value: Number(point?.value),
        }))
        .filter((point) => Number.isFinite(point.time) && Number.isFinite(point.value))
        .sort((left, right) => left.time - right.time);

    const deduped = [];
    cleaned.forEach((point) => {
        const lastPoint = deduped[deduped.length - 1];
        if (lastPoint && lastPoint.time === point.time) {
            deduped[deduped.length - 1] = point;
        } else {
            deduped.push(point);
        }
    });

    return deduped;
}

export default function IrtViz({ symbol = 'AAPL', timeframe = '1m', refreshInterval }) {
    const effectiveRefreshMs = typeof refreshInterval === 'number' && refreshInterval > 0
        ? refreshInterval
        : DEFAULT_HISTORY_REFRESH_MS;
    const containerRef = useRef(null);
    const pointsRef = useRef(null);
    const chartRef = useRef(null);
    
    const { vizOptions = {} } = useVizOptions();

    useEffect(() => {
        let isCancelled = false;

        async function loadHistory() {
            try {
                const res = await fetch(
                    `/api/stocks/history/${encodeURIComponent(symbol)}?tf=${encodeURIComponent(timeframe)}`
                );
                if (!res.ok) {
                    console.error(
                        `Failed to fetch stock history for ${symbol} (${timeframe}): ${res.status}`
                    );
                    return;
                }

                const payload = await res.json();
                if (isCancelled || !pointsRef.current) return;

                const nextSeriesData = normalizeHistoryPoints(payload?.points);
                pointsRef.current.setData(nextSeriesData);
                chartRef.current?.timeScale().fitContent();
            } catch (error) {
                if (!isCancelled) {
                    console.error(
                        `Failed to fetch stock history for ${symbol} (${timeframe}): ${error.message}`
                    );
                }
            }
        }

        const container = containerRef.current;
        if (!container) {
            return undefined;
        }

        const { width, height } = container.getBoundingClientRect();

        const chart = createChart(container, {
            width: Math.max(Math.floor(width), 320),
            height: Math.max(Math.floor(height), MIN_CHART_SIZE_PX),
            layout: vizOptions.layout || { background: { color: '#0b1020' }, textColor: '#d1d4dc' },
            grid: vizOptions.grid || { vertLines: { color: 'rgba(255,255,255,0.05)' }, horzLines: { color: 'rgba(255,255,255,0.05)' } },
            timeScale: {
                tickMarkFormatter: formatDateTime,
                timeVisible: true,
                secondsVisible: false,
                fixLeftEdge: true,
            },
            localization: {
                timeFormatter: formatDateTime,
            },
        });

        if (vizOptions.crosshair) {
            chart.applyOptions({ crosshair: vizOptions.crosshair });
        }
        chartRef.current = chart;

        const baselineSeries = chart.addSeries(BaselineSeries, vizOptions.baseline || {
            baseValue: { type: 'price', price: 100},

            topLineColor: '#22c55e',
            topFillColor1: 'rgba(34,197,94,0.4)',
            topFillColor2: 'rgba(34,197,94,0.05)',

            bottomLineColor: '#ef4444',
            bottomFillColor1: 'rgba(239,68,68,0.4)',
            bottomFillColor2: 'rgba(239,68,68,0.05)',
        });

        pointsRef.current = baselineSeries;
        loadHistory();

        const interval = setInterval(loadHistory, effectiveRefreshMs);

        const resizeChart = () => {
            if (!containerRef.current || !chartRef.current) {
                return;
            }

            const { width: nextWidth, height: nextHeight } = containerRef.current.getBoundingClientRect();
            chartRef.current.resize(
                Math.max(Math.floor(nextWidth), 320),
                Math.max(Math.floor(nextHeight), MIN_CHART_SIZE_PX)
            );
        };

        const rafId = requestAnimationFrame(resizeChart);
        window.addEventListener('resize', resizeChart);
        
        return () => {
            isCancelled = true;
            clearInterval(interval);
            cancelAnimationFrame(rafId);
            window.removeEventListener('resize', resizeChart);
            chart.remove();
            chartRef.current = null;
            pointsRef.current = null;
        };
    }, [ symbol, timeframe, effectiveRefreshMs, vizOptions ]);

    return (
        <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', minHeight: `${MIN_CHART_SIZE_PX}px` }}
        />
    );
}