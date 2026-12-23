import { BarController, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js';
import type { CashflowPoint } from '../api';
import { money, monthLabel } from '../lib/format';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Legend, Tooltip);

const TICK = '#566075';
const short = (v: number) => (Math.abs(v) >= 1000 ? `₹${v / 1000}k` : `₹${v}`);

export function createCashflowChart(canvas: HTMLCanvasElement) {
  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: [] as string[],
      datasets: [
        { label: 'Income', data: [] as number[], backgroundColor: '#5b5bd6', borderRadius: 5, barPercentage: .62 },
        { label: 'Expenses', data: [] as number[], backgroundColor: '#e06666', borderRadius: 5, barPercentage: .62 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 7, boxHeight: 7, padding: 18, color: TICK, font: { size: 11 } } },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${money(Number(c.raw))}` } },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: TICK, font: { size: 11 } } },
        y: { beginAtZero: true, grid: { color: '#f0f2f6' }, border: { display: false }, ticks: { color: TICK, font: { size: 10 }, callback: v => short(Number(v)) } },
      },
    },
  });
  return {
    update(points: CashflowPoint[]) {
      chart.data.labels = points.map(p => monthLabel(p.month));
      chart.data.datasets[0]!.data = points.map(p => p.income);
      chart.data.datasets[1]!.data = points.map(p => p.expense);
      chart.update();
    },
    destroy: () => chart.destroy(),
  };
}
