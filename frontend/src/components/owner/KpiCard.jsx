import Icon from "../Icon.jsx";

export default function KpiCard({ icon, label, value, sub, tone }) {
  return (
    <div className="bg-base-200 rounded-xl p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
          {label}
        </span>
        {icon && (
          <Icon
            name={icon}
            className={tone === "error" ? "text-error" : "text-primary"}
          />
        )}
      </div>
      <div
        className={`font-headline text-4xl tracking-tight mt-3 ${tone === "error" ? "text-error" : ""}`}
      >
        {value}
      </div>
      {sub && <div className="text-xs text-base-content/60 mt-1">{sub}</div>}
    </div>
  );
}
