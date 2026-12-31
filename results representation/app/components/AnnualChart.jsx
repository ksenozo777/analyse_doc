import "chart.js/auto"
import { Bar } from "react-chartjs-2"
import { series } from "../lib/catalog.mjs"

const labels = {
  id: "values",
  afterDatasetsDraw(chart) {
    const c = chart.ctx
    const style = getComputedStyle(chart.canvas)
    c.save()
    c.font = "600 11px " + style.fontFamily
    c.textAlign = "center"
    c.fillStyle = style.color
    chart.data.datasets.forEach((s, i) => {
      if (!chart.isDatasetVisible(i)) return
      chart
        .getDatasetMeta(i)
        .data.forEach((b, j) => c.fillText(s.data[j], b.x, b.y - 7))
    })
    c.restore()
  },
}

export function Chart({ data, open }) {
  const years = data.annual.map((a) => a.year)
  // Chart.js paints on canvas, so resolve the same tokens used by the shadcn cards and legend.
  const style = getComputedStyle(document.documentElement)
  const token = (k) => style.getPropertyValue("--" + k).trim()
  const ticks = {
    color: token("muted-foreground"),
    font: { family: style.fontFamily, size: 11 },
  }
  return (
    <div className="relative min-h-60 grow sm:min-h-72">
      <Bar
        className="absolute inset-0"
        aria-label="Годовые значения также приведены в таблице"
        plugins={[labels]}
        data={{
          labels: years,
          datasets: series.map((label, i) => ({
            label,
            data: data.annual.map((a) => (i ? a.starts : a.documents)),
            backgroundColor: token("chart-" + (i + 1)),
            borderRadius: 4,
            maxBarThickness: 32,
            categoryPercentage: 0.78,
            barPercentage: 0.9,
          })),
        }}
        options={{
          maintainAspectRatio: false,
          animation: false,
          layout: { padding: { top: 16 } },
          plugins: { legend: { display: false } },
          onClick: (ev, els) => {
            if (els.length)
              open(els[0].datasetIndex ? "initiatives" : "documents", {
                year: years[els[0].index],
              })
          },
          onHover: (ev, els) => {
            ev.native.target.style.cursor = els.length ? "pointer" : "default"
          },
          scales: {
            y: {
              beginAtZero: true,
              grace: "8%",
              ticks: { ...ticks, precision: 0 },
              grid: { color: token("border") },
              border: { display: false },
            },
            x: {
              ticks: { ...ticks, autoSkip: false, maxRotation: 45 },
              grid: { display: false },
              border: { display: false },
            },
          },
        }}
      />
    </div>
  )
}
