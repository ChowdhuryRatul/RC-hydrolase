/* eslint-disable react/prop-types */
import { useEffect, useRef } from "react";

// chart js package
import Chart from "chart.js/auto";

const generateChart = (canvas, chartData, title) => {
  const previousChart = Chart.getChart(canvas);
  if (previousChart) previousChart.destroy();

  new Chart(canvas, {
    type: "doughnut",
    data: chartData,
    options: {
      plugins: {
        legend: {
          display: false,
          position: "right",
        },
        title: {
          display: true,
          text: title + " distribution",
          color: "#444444",
          font: {
            family:
              '-apple-system, BlinkMacSystemFont, "Inter", "Helvetica Neue", Arial, sans-serif',
            size: 18,
            weight: "600",
          },
        },
      },
      maintainAspectRatio: true,
    },
    plugins: {},
  });
};

const PieChart = ({ data, title }) => {
  const canvasRef = useRef();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const chartData = data ?? {
      labels: ["Red", "Blue", "Yellow"],
      datasets: [
        {
          label: "My First Dataset",
          data: [300, 50, 100],
          backgroundColor: [
            "rgb(255, 99, 132)",
            "rgb(54, 162, 235)",
            "rgb(255, 205, 86)",
          ],
          hoverOffset: 4,
        },
      ],
    };

    generateChart(canvas, chartData, title);
    return () => {
      const chart = Chart.getChart(canvas);
      if (chart) chart.destroy();
    };
  }, [data, title]);

  return <canvas ref={canvasRef}></canvas>;
};

export default PieChart;
