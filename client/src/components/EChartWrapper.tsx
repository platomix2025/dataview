import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface EChartWrapperProps {
  option: unknown;
  height?: number | string;
  className?: string;
}

export default function EChartWrapper({ option, height = 300, className = "" }: EChartWrapperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    chartRef.current = echarts.init(containerRef.current, "dark");

    const resizeObserver = new ResizeObserver(() => {
      chartRef.current?.resize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chartRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!chartRef.current || !option) return;
    try {
      chartRef.current.setOption(option as echarts.EChartsOption, true);
    } catch (e) {
      console.warn("ECharts option error:", e);
    }
  }, [option]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        height: typeof height === "number" ? `${height}px` : height,
        width: "100%",
        background: "transparent",
      }}
    />
  );
}
