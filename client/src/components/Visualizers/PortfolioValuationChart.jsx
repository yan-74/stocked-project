import { useEffect, useMemo, useRef, useState } from "react";
import { LineSeries, LineStyle, createChart } from "lightweight-charts";
import Skeleton from "../common/Skeleton";
import "./PortfolioValuationChart.css";

const MIN_HEIGHT = 260;

function normalizePoints(points) {
  if (!Array.isArray(points)) return [];

  return points
    .map((point) => {
      const time = typeof point?.time === "string" ? point.time : "";
      const value = Number(point?.value);
      if (!time || !Number.isFinite(value)) return null;
      return { time, value };
    })
    .filter(Boolean)
    .sort((a, b) => a.time.localeCompare(b.time));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function getViewport(container) {
  return {
    width: Math.max(container?.clientWidth || 0, 1),
    height: Math.max(container?.clientHeight || 0, MIN_HEIGHT),
  };
}

export default function PortfolioValuationChart({
  points,
  loading,
  error,
  startingCapital = 100000,
  bucket = "month",
  onBucketChange,
}) {
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const [isFreeScrollEnabled, setIsFreeScrollEnabled] = useState(false);

  const chartPoints = useMemo(() => normalizePoints(points), [points]);
  const firstPoint = chartPoints[0] || null;
  const lastPoint = chartPoints[chartPoints.length - 1] || null;

  const shouldShowChart = !loading && !error && chartPoints.length > 0;

  useEffect(() => {
    if (!shouldShowChart || !chartContainerRef.current || chartRef.current) return;

    let resizeObserver = null;
    let disposed = false;

    try {
      const viewport = getViewport(chartContainerRef.current);
      const chart = createChart(chartContainerRef.current, {
        width: viewport.width,
        height: viewport.height,
        layout: {
          background: { color: "#121212" },
          textColor: "#9ca3af",
        },
        grid: {
          vertLines: { color: "rgba(156, 163, 175, 0.08)" },
          horzLines: { color: "rgba(156, 163, 175, 0.08)" },
        },
        rightPriceScale: {
          borderColor: "rgba(156, 163, 175, 0.24)",
        },
        timeScale: {
          borderColor: "rgba(156, 163, 175, 0.24)",
          fixLeftEdge: true,
          rightOffset: 1,
        },
        crosshair: {
          vertLine: { color: "rgba(74, 222, 128, 0.35)" },
          horzLine: { color: "rgba(74, 222, 128, 0.2)" },
        },
        handleScroll: isFreeScrollEnabled,
        handleScale: isFreeScrollEnabled,
        kineticScroll: {
          mouse: isFreeScrollEnabled,
          touch: isFreeScrollEnabled,
        },
      });

      const series = chart.addSeries(LineSeries, {
        color: "#4ade80",
        lineWidth: 2,
        priceLineColor: "#4ade80",
        lastValueVisible: true,
        crosshairMarkerVisible: true,
      });

      const baselineValue = Number(startingCapital);
      if (Number.isFinite(baselineValue) && baselineValue >= 0) {
        series.createPriceLine({
          price: baselineValue,
          color: "#3b82f6",
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "Start",
        });
      }

      chartRef.current = chart;
      seriesRef.current = series;

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          if (!chartContainerRef.current || !chartRef.current || disposed) return;
          const next = getViewport(chartContainerRef.current);
          chartRef.current.resize(next.width, next.height);
        });

        resizeObserver.observe(chartContainerRef.current);
      }
    } catch (initError) {
      console.error("[PortfolioValuationChart] Chart initialization failed:", initError);
    }

    return () => {
      disposed = true;
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (chartRef.current) {
        chartRef.current.remove();
      }
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [shouldShowChart, startingCapital, isFreeScrollEnabled]);

  useEffect(() => {
    if (!chartRef.current) return;

    chartRef.current.applyOptions({
      handleScroll: isFreeScrollEnabled,
      handleScale: isFreeScrollEnabled,
      kineticScroll: {
        mouse: isFreeScrollEnabled,
        touch: isFreeScrollEnabled,
      },
      timeScale: {
        rightOffset: isFreeScrollEnabled ? 8 : 1,
      },
    });

    if (!isFreeScrollEnabled && chartPoints.length > 1) {
      chartRef.current.timeScale().fitContent();
    }
  }, [isFreeScrollEnabled, chartPoints]);

  useEffect(() => {
    if (!seriesRef.current || !chartRef.current) return;
    seriesRef.current.setData(chartPoints);

    const baselineValue = Number(startingCapital);
    if (chartPoints.length > 0 && Number.isFinite(baselineValue)) {
      const values = chartPoints.map((point) => Number(point.value)).filter(Number.isFinite);
      values.push(baselineValue);

      const minValue = Math.min(...values);
      const maxValue = Math.max(...values);
      const spread = Math.max(maxValue - minValue, 1);
      const padding = spread * 0.12;

      chartRef.current.priceScale("right").setVisibleRange({
        from: minValue - padding,
        to: maxValue + padding,
      });
    }

    if (!isFreeScrollEnabled && chartPoints.length > 1) {
      chartRef.current.timeScale().fitContent();
    }
  }, [chartPoints, startingCapital, isFreeScrollEnabled]);

  return (
    <section className="portfolio-history-card" aria-label="Portfolio value history">
      <div className="portfolio-history-head">
        <div>
          <h2 className="portfolio-history-title">Portfolio Value History</h2>
          {lastPoint ? (
            <p className="portfolio-history-latest">Latest: {formatCurrency(lastPoint.value)}</p>
          ) : null}
        </div>
        <div className="portfolio-history-controls">
          <label className="portfolio-history-bucket-wrap" htmlFor="portfolio-history-bucket">
            <span className="portfolio-history-bucket-label">View</span>
            <select
              id="portfolio-history-bucket"
              className="portfolio-history-bucket"
              value={bucket}
              onChange={(event) => onBucketChange?.(event.target.value)}
            >
              <option value="day">Daily</option>
              <option value="month">Monthly</option>
            </select>
          </label>

          <label className="portfolio-history-scroll-wrap" htmlFor="portfolio-history-scroll">
            <input
              id="portfolio-history-scroll"
              type="checkbox"
              checked={isFreeScrollEnabled}
              onChange={(event) => setIsFreeScrollEnabled(event.target.checked)}
            />
            <span>Free Scroll</span>
          </label>
        </div>
      </div>

      {loading ? (
        <Skeleton className="portfolio-history-skeleton" height={MIN_HEIGHT} width="100%" />
      ) : null}
      

      {!loading && error ? (
        <p className="portfolio-history-message portfolio-history-error">{error}</p>
      ) : null}

      {!loading && !error && chartPoints.length === 0 ? (
        <p className="portfolio-history-message">
          No valuation history yet. Make a trade or wait for the daily snapshot.
        </p>
      ) : null}

      {shouldShowChart ? (
        <>
          <div className="portfolio-history-chart" ref={chartContainerRef} />
          <p className="portfolio-history-range">
            {firstPoint ? firstPoint.time : "--"} to {lastPoint ? lastPoint.time : "--"}
          </p>
        </>
      ) : null}
    </section>
  );
}
