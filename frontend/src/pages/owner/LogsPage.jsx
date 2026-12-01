import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import api, { errMsg } from "../../api/client.js";
import Pager from "../../components/owner/Pager.jsx";
import useApi from "../../hooks/useApi.js";
import useDebounce from "../../hooks/useDebounce.js";
import {
  describeEvent,
  fmtDate,
  statusBadge,
  timeAgo,
} from "../../utils/format.js";

const TABS = ["requests", "errors", "events"];
const who = (u) => u?.name || u?.email || "—";

export default function LogsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "requests";
  const user = params.get("user") || "";

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [slow, setSlow] = useState("");
  const [type, setType] = useState("");
  const [route, setRoute] = useState("");
  const debouncedRoute = useDebounce(route);
  const [clearError, setClearError] = useState("");

  useEffect(
    () => setPage(1),
    [tab, status, method, slow, type, debouncedRoute, user],
  );

  const filters =
    tab === "requests"
      ? { status, method, slow, route: debouncedRoute, user }
      : tab === "errors"
        ? { route: debouncedRoute, user }
        : { type, user };
  const { data, error, loading, reload } = useApi(`/owner/logs/${tab}`, {
    ...filters,
    page,
  });
  const types = useApi("/owner/logs/event-types");

  const setTab = (t) => setParams(user ? { tab: t, user } : { tab: t });
  const clearUser = () => setParams({ tab });

  const clearErrors = async () => {
    if (!window.confirm("Delete all error log entries?")) return;
    try {
      await api.delete("/owner/logs/errors");
      await reload();
    } catch (e) {
      setClearError(errMsg(e));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div role="tablist" className="tabs tabs-box">
          {TABS.map((t) => (
            <button
              key={t}
              role="tab"
              className={`tab capitalize ${t === tab ? "tab-active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "errors" && (
          <button
            className="btn btn-sm btn-error btn-outline"
            onClick={clearErrors}
          >
            Clear all
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        {tab === "requests" && (
          <>
            <select
              className="select select-sm w-32"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Any status</option>
              <option value="2xx">2xx</option>
              <option value="3xx">3xx</option>
              <option value="4xx">4xx</option>
              <option value="5xx">5xx</option>
            </select>
            <select
              className="select select-sm w-28"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              <option value="">Any method</option>
              <option>GET</option>
              <option>POST</option>
              <option>PATCH</option>
              <option>DELETE</option>
            </select>
            <select
              className="select select-sm w-36"
              value={slow}
              onChange={(e) => setSlow(e.target.value)}
            >
              <option value="">Any speed</option>
              <option value="300">≥ 300 ms</option>
              <option value="1000">≥ 1 s</option>
              <option value="3000">≥ 3 s</option>
            </select>
          </>
        )}
        {tab === "events" && (
          <select
            className="select select-sm w-48"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">All event types</option>
            {types.data?.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
        {tab !== "events" && (
          <input
            className="input input-sm w-52"
            placeholder="Route contains…"
            value={route}
            onChange={(e) => setRoute(e.target.value)}
          />
        )}
        {user && (
          <button className="badge badge-primary gap-1" onClick={clearUser}>
            one user ✕
          </button>
        )}
      </div>

      {(error || clearError) && (
        <div role="alert" className="alert alert-error">
          {error || clearError}
        </div>
      )}

      <div
        className={`bg-white rounded-xl shadow-sm overflow-x-auto ${loading ? "opacity-60" : ""}`}
      >
        {tab === "requests" && (
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Time</th>
                <th>Method</th>
                <th>Route</th>
                <th>Status</th>
                <th className="text-right">ms</th>
                <th>User</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((r) => (
                <tr key={r._id}>
                  <td
                    className="whitespace-nowrap text-xs"
                    title={fmtDate(r.createdAt)}
                  >
                    {timeAgo(r.createdAt)}
                  </td>
                  <td className="font-mono text-xs">{r.method}</td>
                  <td className="font-mono text-xs">{r.route}</td>
                  <td>
                    <span className={`badge badge-sm ${statusBadge(r.status)}`}>
                      {r.status}
                    </span>
                  </td>
                  <td
                    className={`text-right ${r.durationMs >= 1000 ? "text-error font-semibold" : ""}`}
                  >
                    {r.durationMs}
                  </td>
                  <td className="text-xs">{who(r.user)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "errors" && (
          <div className="divide-y divide-base-200">
            {data?.items.map((e) => (
              <details key={e._id} className="p-4">
                <summary className="cursor-pointer flex flex-wrap items-center gap-3">
                  <span className="badge badge-error badge-sm">{e.status}</span>
                  <span className="font-semibold">{e.message}</span>
                  <span className="font-mono text-xs text-base-content/60">
                    {e.method} {e.route}
                  </span>
                  <span
                    className="text-xs text-base-content/50 ml-auto"
                    title={fmtDate(e.createdAt)}
                  >
                    {timeAgo(e.createdAt)} · {who(e.user)}
                  </span>
                </summary>
                <pre className="mt-3 text-xs bg-base-200 rounded p-3 overflow-x-auto whitespace-pre-wrap">
                  {e.stack}
                </pre>
              </details>
            ))}
            {data && data.items.length === 0 && (
              <p className="p-8 text-center text-base-content/60">
                No errors. 🎉
              </p>
            )}
          </div>
        )}

        {tab === "events" && (
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Time</th>
                <th>Event</th>
                <th>User</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((e) => (
                <tr key={e._id}>
                  <td
                    className="whitespace-nowrap text-xs"
                    title={fmtDate(e.createdAt)}
                  >
                    {timeAgo(e.createdAt)}
                  </td>
                  <td>
                    <span className="badge badge-sm badge-ghost">{e.type}</span>
                  </td>
                  <td className="text-xs">{who(e.user)}</td>
                  <td className="text-xs text-base-content/70">
                    {describeEvent(e)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {data && (
        <Pager
          page={data.page}
          pages={data.pages}
          total={data.total}
          onPage={setPage}
        />
      )}
    </div>
  );
}
