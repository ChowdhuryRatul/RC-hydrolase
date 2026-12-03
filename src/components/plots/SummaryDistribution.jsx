/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { Alert, Spin } from "antd";
import Chart from "chart.js/auto";

import ContentSiderLayout from "../layout/ContentSiderLayout";
import { useSummaryStatistics } from "../../lib/summaryStatistics";
import "./summary.css";

// Same palette as the supplied sample chart (matplotlib tab10, plus a light "Other").
const COLORS = ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd",
  "#8c564b", "#e377c2", "#7f7f7f", "#bcbd22", "#17becf"];
const OTHER_COLOR = "#9edae5";

const colorOf = (slice, index) => (slice.otherCategories ? OTHER_COLOR : COLORS[index % COLORS.length]);
const percent = (fraction) => `${(fraction * 100).toFixed(1)}%`;

const SummaryPie = ({ summary }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const chart = new Chart(canvasRef.current, {
      type: "pie",
      data: {
        labels: summary.slices.map((slice) => slice.category),
        datasets: [
          {
            data: summary.slices.map((slice) => slice.count),
            backgroundColor: summary.slices.map(colorOf),
            borderColor: "#ffffff",
            borderWidth: 1,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        maintainAspectRatio: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => {
                const slice = summary.slices[context.dataIndex];
                return ` ${slice.count.toLocaleString()} (${percent(slice.fraction)})`;
              },
            },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [summary]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`${summary.label}: ${summary.slices
        .map((slice) => `${slice.category} ${percent(slice.fraction)}`)
        .join(", ")}`}
    />
  );
};

const SummaryDistribution = () => {
  const { summaries, error } = useSummaryStatistics();
  const [selected, setSelected] = useState(null);

  if (error) {
    return <Alert type="error" showIcon message="The database statistics could not be loaded." />;
  }
  if (!summaries) {
    return (
      <div className="summary-loading">
        <Spin />
      </div>
    );
  }

  const summary = summaries.find((item) => item.dimension === selected) ?? summaries[0];
  if (!summary) return null;

  return (
    <ContentSiderLayout
      defaultSelectedKeys={summary.dimension}
      items={summaries.map((item) => ({ key: item.dimension, label: item.label }))}
      onClick={({ key }) => setSelected(key)}
    >
      <div className="summary-chart">
        <div className="summary-chart-title">
          {summary.label}
          <span>
            {summary.total.toLocaleString()} entries · {summary.categories.toLocaleString()} categories
          </span>
        </div>
        <div className="chart-frame">
          <SummaryPie summary={summary} />
        </div>
        <ol className="summary-legend">
          {summary.slices.map((slice, index) => (
            <li key={slice.category}>
              <span className="summary-swatch" style={{ background: colorOf(slice, index) }} />
              <span className="summary-name">
                {slice.otherCategories
                  ? `Other (${slice.otherCategories.toLocaleString()} categories)`
                  : slice.category}
              </span>
              <span className="summary-value">
                {slice.count.toLocaleString()} · {percent(slice.fraction)}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </ContentSiderLayout>
  );
};

export default SummaryDistribution;
