import { useState } from "react";
import { Link } from "react-router";
import BarChart from "../../components/owner/BarChart.jsx";
import KpiCard from "../../components/owner/KpiCard.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../hooks/useApi.js";
import { num } from "../../utils/format.js";

export default function OverviewPage() {
  const [days, setDays] = useState(30);
  const { data, error, loading } = useApi("/owner/overview", { days });

  if (error)
    return (
      <div role="alert" className="alert alert-error">
        {error}
      </div>
    );
  if (!data) return <Spinner />;

  const {
    totals,
    visitors,
    period,
    series,
    topCollections,
    modes,
    wpmBuckets,
  } = data;
  const serie = (key) => series.map((d) => ({ label: d.date, value: d[key] }));
  const modeTotal = (modes.words || 0) + (modes.sentences || 0) || 1;
  const maxBucket = Math.max(1, ...wpmBuckets.map((b) => b.count));
  const errorsInRange = series.reduce((n, d) => n + d.errors, 0);

  return (
    <div className={`space-y-8 ${loading ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-2xl">Last {days} days</h2>
        <select
          className="select select-sm w-36"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
          <option value={90}>90 days</option>
          <option value={365}>1 year</option>
        </select>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon="group"
          label="Total users"
          value={num(totals.users)}
          sub={`${num(totals.disabledUsers)} disabled`}
        />
        <KpiCard
          icon="person_add"
          label="New users"
          value={num(period.newUsers)}
          sub={`in the last ${days} days`}
        />
        <KpiCard
          icon="visibility"
          label="Visitors"
          value={num(visitors.dau)}
          sub={`today · ${num(visitors.wau)} this week · ${num(visitors.mau)} this month`}
        />
        <KpiCard
          icon="keyboard"
          label="Practising users"
          value={num(period.practiceUsers)}
          sub="finished at least one session"
        />
        <KpiCard
          icon="check_circle"
          label="Sessions"
          value={num(period.sessions)}
          sub={`${num(totals.sessions)} all time`}
        />
        <KpiCard
          icon="speed"
          label="Average WPM"
          value={period.avgWpm}
          sub={`best ${period.bestWpm}`}
        />
        <KpiCard
          icon="target"
          label="Average accuracy"
          value={`${period.avgAccuracy}%`}
          sub={`${num(period.words)} words typed`}
        />
        <KpiCard
          icon="error"
          label="Server errors"
          value={num(errorsInRange)}
          tone={errorsInRange ? "error" : undefined}
          sub="HTTP 5xx in this range"
        />
      </section>

      <section className="grid lg:grid-cols-2 gap-5">
        <BarChart title="Sessions per day" data={serie("sessions")} />
        <BarChart
          title="Practising users per day"
          data={serie("activeUsers")}
          color="bg-accent"
        />
        <BarChart
          title="New users per day"
          data={serie("signups")}
          color="bg-success"
        />
        <BarChart
          title="API requests per day"
          data={serie("requests")}
          color="bg-secondary"
        />
      </section>

      <section className="grid lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl shadow-sm p-5 lg:col-span-2">
          <h3 className="font-headline text-xl mb-3">Top collections</h3>
          {topCollections.length === 0 ? (
            <p className="text-sm text-base-content/60">
              No practice in this range yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Collection</th>
                    <th className="text-right">Sessions</th>
                    <th className="text-right">Learners</th>
                    <th className="text-right">Avg WPM</th>
                  </tr>
                </thead>
                <tbody>
                  {topCollections.map((c) => (
                    <tr key={c._id}>
                      <td>
                        <Link
                          to={`/collections/${c._id}`}
                          className="link link-hover font-semibold"
                        >
                          {c.title}
                        </Link>
                      </td>
                      <td className="text-right">{num(c.sessions)}</td>
                      <td className="text-right">{num(c.learners)}</td>
                      <td className="text-right">{c.avgWpm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm p-5 space-y-6">
          <div>
            <h3 className="font-headline text-xl mb-3">Words vs sentences</h3>
            {["words", "sentences"].map((m) => (
              <div key={m} className="mb-2">
                <div className="flex justify-between text-xs mb-1">
                  <span className="capitalize">{m}</span>
                  <span>{num(modes[m] || 0)}</span>
                </div>
                <progress
                  className={`progress ${m === "words" ? "progress-primary" : "progress-accent"} w-full h-2`}
                  value={modes[m] || 0}
                  max={modeTotal}
                />
              </div>
            ))}
          </div>
          <div>
            <h3 className="font-headline text-xl mb-3">WPM distribution</h3>
            {wpmBuckets.length === 0 && (
              <p className="text-sm text-base-content/60">No data yet.</p>
            )}
            {wpmBuckets.map((b) => (
              <div
                key={b.label}
                className="flex items-center gap-2 text-xs mb-1.5"
              >
                <span className="w-14 text-base-content/60">{b.label}</span>
                <div className="flex-1 bg-base-200 rounded h-3">
                  <div
                    className="bg-primary rounded h-3"
                    style={{ width: `${(b.count / maxBucket) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right">{b.count}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <p className="text-xs text-base-content/50">
        Days are UTC. Visitor numbers count signed-in users by their last
        activity; request logs are kept for 30 days.
      </p>
    </div>
  );
}
