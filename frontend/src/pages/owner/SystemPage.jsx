import { useState } from "react";
import KpiCard from "../../components/owner/KpiCard.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../hooks/useApi.js";
import { fmtUptime, num } from "../../utils/format.js";

function Row({ k, v }) {
  return (
    <div className="flex justify-between py-1.5 text-sm">
      <span className="text-base-content/60">{k}</span>
      <span className="font-mono">{v}</span>
    </div>
  );
}

function RouteTable({ title, rows, extra }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <h3 className="font-headline text-xl mb-3">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-base-content/60">
          No traffic in the last hour.
        </p>
      ) : (
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Route</th>
              <th className="text-right">Hits</th>
              <th className="text-right">Avg ms</th>
              {extra && <th className="text-right">5xx</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.method + r.route}>
                <td className="font-mono text-xs">
                  <span className="text-base-content/50">{r.method}</span>{" "}
                  {r.route}
                </td>
                <td className="text-right">{r.count}</td>
                <td className="text-right">{r.avgMs}</td>
                {extra && (
                  <td
                    className={`text-right ${r.errors ? "text-error font-semibold" : ""}`}
                  >
                    {r.errors}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function SystemPage() {
  const [live, setLive] = useState(true);
  const { data, error } = useApi(
    "/owner/system",
    {},
    { refreshMs: live ? 10000 : 0 },
  );

  if (error && !data)
    return (
      <div role="alert" className="alert alert-error">
        {error}
      </div>
    );
  if (!data) return <Spinner />;

  const { traffic: t, topRoutes, slowRoutes, process: p, database: d } = data;
  const dbOk = d.state === "connected";

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-2xl">Health</h2>
        <label className="label cursor-pointer gap-2 text-sm">
          <input
            type="checkbox"
            className="toggle toggle-primary toggle-sm"
            checked={live}
            onChange={(e) => setLive(e.target.checked)}
          />
          Refresh every 10 s
        </label>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon="dns"
          label="Database"
          value={d.state}
          tone={dbOk ? undefined : "error"}
          sub={d.name}
        />
        <KpiCard
          icon="schedule"
          label="Uptime"
          value={fmtUptime(p.uptimeSec)}
          sub={`Node ${p.node}`}
        />
        <KpiCard
          icon="bolt"
          label="Requests / min"
          value={t.perMinute}
          sub={`${num(t.requests)} in the last hour`}
        />
        <KpiCard
          icon="error"
          label="Server errors (24 h)"
          value={num(t.errors24h)}
          tone={t.errors24h ? "error" : undefined}
          sub={`${t.serverErrors} in the last hour`}
        />
        <KpiCard
          icon="timer"
          label="Response p50"
          value={`${t.p50Ms} ms`}
          sub={`average ${t.avgMs} ms`}
        />
        <KpiCard
          icon="timer"
          label="Response p95"
          value={`${t.p95Ms} ms`}
          sub={`slowest ${t.maxMs} ms`}
          tone={t.p95Ms > 1000 ? "error" : undefined}
        />
        <KpiCard
          icon="warning"
          label="Client errors (1 h)"
          value={num(t.clientErrors)}
          sub="HTTP 4xx"
        />
        <KpiCard
          icon="group"
          label="Unique visitors (1 h)"
          value={num(t.uniqueVisitors)}
          sub="distinct hashed IPs"
        />
      </section>

      <section className="grid lg:grid-cols-2 gap-5">
        <RouteTable title="Busiest routes (1 h)" rows={topRoutes} extra />
        <RouteTable title="Slowest routes (1 h)" rows={slowRoutes} />
      </section>

      <section className="grid lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="font-headline text-xl mb-2">Server</h3>
          <Row k="Environment" v={p.env} />
          <Row k="Memory (RSS)" v={`${p.rssMb} MB`} />
          <Row k="Heap used" v={`${p.heapUsedMb} / ${p.heapTotalMb} MB`} />
          <Row k="Load average" v={p.loadAvg.join(" · ")} />
          <Row k="CPU cores" v={p.cpus} />
          <Row
            k="System memory free"
            v={`${p.systemMemFreeMb} / ${p.systemMemTotalMb} MB`}
          />
        </div>
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="font-headline text-xl mb-2">Database</h3>
          <Row k="Collections" v={d.collections} />
          <Row k="Documents" v={num(d.documents)} />
          <Row k="Data size" v={`${d.dataMb} MB`} />
          <Row k="Storage size" v={`${d.storageMb} MB`} />
          <Row k="Index size" v={`${d.indexMb} MB`} />
        </div>
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="font-headline text-xl mb-2">
            Documents per collection
          </h3>
          {Object.entries(d.counts).map(([k, v]) => (
            <Row key={k} k={k} v={num(v)} />
          ))}
        </div>
      </section>
    </div>
  );
}
