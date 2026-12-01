import { useState } from "react";
import { Link, useParams } from "react-router";
import api, { errMsg } from "../../api/client.js";
import ActivityGraph from "../../components/ActivityGraph.jsx";
import KpiCard from "../../components/owner/KpiCard.jsx";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../hooks/useApi.js";
import { describeEvent, fmtDate, num, timeAgo } from "../../utils/format.js";
import { activityStats } from "../../utils/stats.js";

export default function UserDetailPage() {
  const { id } = useParams();
  const { data, error, reload } = useApi(`/owner/users/${id}`);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  if (error)
    return (
      <div role="alert" className="alert alert-error">
        {error}
      </div>
    );
  if (!data) return <Spinner />;

  const { user, activity, progress, events, totals } = data;
  const streaks = activityStats(activity);
  const locked = user.role === "owner";

  const act = async (path, body) => {
    setBusy(true);
    setActionError("");
    try {
      await api.patch(`/owner/users/${id}/${path}`, body);
      await reload();
    } catch (e) {
      setActionError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <Link
        to="/owner/users"
        className="text-xs font-semibold text-primary hover:underline"
      >
        ← All users
      </Link>

      <header className="bg-base-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center gap-5 justify-between">
        <div className="flex items-center gap-4">
          <div className="avatar">
            <div className="w-16 rounded-full bg-base-300">
              {user.picture && (
                <img src={user.picture} alt="" referrerPolicy="no-referrer" />
              )}
            </div>
          </div>
          <div>
            <h2 className="font-headline text-3xl leading-tight">
              {user.name || user.email}
            </h2>
            <div className="text-sm text-base-content/70">{user.email}</div>
            <div className="mt-2 flex gap-2">
              <span className="badge badge-primary badge-soft">
                {user.role}
              </span>
              {user.disabled && (
                <span className="badge badge-error">disabled</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            className="select select-sm w-32"
            value={user.role === "owner" ? "owner" : user.role}
            disabled={locked || busy}
            onChange={(e) => act("role", { role: e.target.value })}
          >
            {locked && <option value="owner">owner</option>}
            <option value="admin">admin</option>
            <option value="user">user</option>
          </select>
          <button
            className={`btn btn-sm ${user.disabled ? "btn-success" : "btn-error btn-outline"}`}
            disabled={locked || busy}
            onClick={() => act("status", { disabled: !user.disabled })}
          >
            {user.disabled ? "Enable account" : "Disable account"}
          </button>
          <Link
            to={`/owner/logs?tab=requests&user=${user._id}`}
            className="btn btn-sm btn-ghost"
          >
            Request log
          </Link>
        </div>
      </header>
      {(actionError || locked) && (
        <p
          className={`text-sm ${actionError ? "text-error" : "text-base-content/60"}`}
        >
          {actionError ||
            "Owners are managed through the OWNER_EMAILS setting on the server."}
        </p>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon="check_circle"
          label="Sessions"
          value={num(totals.sessions)}
          sub={`${streaks.activeDays} active days`}
        />
        <KpiCard
          icon="speed"
          label="Average WPM"
          value={totals.avgWpm}
          sub={`best ${totals.bestWpm}`}
        />
        <KpiCard
          icon="target"
          label="Average accuracy"
          value={`${totals.avgAccuracy}%`}
        />
        <KpiCard
          icon="local_fire_department"
          label="Streak"
          value={streaks.current}
          sub={`longest ${streaks.longest} days`}
        />
        <KpiCard
          icon="login"
          label="Logins"
          value={num(user.loginCount)}
          sub={`last: ${timeAgo(user.lastLoginAt)}`}
        />
        <KpiCard
          icon="visibility"
          label="Last seen"
          value={timeAgo(user.lastSeenAt)}
        />
        <KpiCard
          icon="event"
          label="Joined"
          value={new Date(user.createdAt).toLocaleDateString("en")}
        />
        <KpiCard
          icon="keyboard"
          label="Words typed"
          value={num(streaks.words)}
        />
      </section>

      <section className="bg-white rounded-xl shadow-sm p-6">
        <h3 className="font-headline text-2xl mb-4">Practice activity</h3>
        <ActivityGraph activity={activity} />
      </section>

      <section className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="font-headline text-xl mb-3">
            Progress per collection
          </h3>
          {progress.length === 0 ? (
            <p className="text-sm text-base-content/60">
              Has not started any collection.
            </p>
          ) : (
            <ul className="space-y-3">
              {progress.map((p) => (
                <li
                  key={p._id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="font-semibold">
                    {p.collectionId?.title ?? "(deleted)"}
                  </span>
                  <span className="text-xs text-base-content/60">
                    {p.completed
                      ? "completed"
                      : `set ${p.currentSet?.position ?? "?"}/${p.collectionId?.setsCount ?? "?"} · ${p.mode} @${p.index}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm p-5">
          <h3 className="font-headline text-xl mb-3">Recent events</h3>
          {events.length === 0 ? (
            <p className="text-sm text-base-content/60">Nothing yet.</p>
          ) : (
            <ul className="divide-y divide-base-200">
              {events.map((e) => (
                <li
                  key={e._id}
                  className="py-2 flex items-start justify-between gap-3 text-sm"
                >
                  <div>
                    <span className="badge badge-sm badge-ghost mr-2">
                      {e.type}
                    </span>
                    <span className="text-base-content/70">
                      {describeEvent(e)}
                    </span>
                  </div>
                  <span
                    className="text-xs text-base-content/50 whitespace-nowrap"
                    title={fmtDate(e.createdAt)}
                  >
                    {timeAgo(e.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
