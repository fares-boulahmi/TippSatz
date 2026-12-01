/**
 * Tiny dependency-free bar chart.
 * data: [{ label: '2026-11-24', value: 12 }]
 */
export default function BarChart({
  title,
  data,
  color = "bg-primary",
  height = 110,
  unit = "",
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((n, d) => n + d.value, 0);

  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="font-headline text-xl">{title}</h3>
        <span className="text-xs text-base-content/60">
          total {total.toLocaleString("en")}
          {unit} · peak {max.toLocaleString("en")}
        </span>
      </div>
      <div className="flex items-end gap-px" style={{ height }}>
        {data.map((d) => (
          <div
            key={d.label}
            title={`${d.label}: ${d.value.toLocaleString("en")}${unit}`}
            className={`flex-1 rounded-t-[2px] min-h-[2px] ${d.value ? color : "bg-base-300"}`}
            style={{ height: `${Math.max((d.value / max) * 100, 2)}%` }}
          />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-base-content/50 mt-1.5">
        <span>{data[0]?.label.slice(5)}</span>
        <span>{data[data.length - 1]?.label.slice(5)}</span>
      </div>
    </div>
  );
}
