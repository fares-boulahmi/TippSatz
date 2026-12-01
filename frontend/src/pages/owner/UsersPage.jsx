import { useEffect, useState } from "react";
import { Link } from "react-router";
import Icon from "../../components/Icon.jsx";
import Pager from "../../components/owner/Pager.jsx";
import useApi from "../../hooks/useApi.js";
import useDebounce from "../../hooks/useDebounce.js";
import { num, timeAgo } from "../../utils/format.js";

const ROLE_BADGE = {
  owner: "badge-primary",
  admin: "badge-ghost",
  user: "badge-ghost",
};

export default function UsersPage() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("created");
  const [page, setPage] = useState(1);
  const search = useDebounce(q);

  useEffect(() => setPage(1), [search, role, status, sort]);
  const { data, error, loading } = useApi("/owner/users", {
    q: search,
    role,
    status,
    sort,
    page,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        <label className="input input-sm flex items-center gap-2 w-full sm:w-72">
          <Icon name="search" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or email"
          />
        </label>
        <select
          className="select select-sm w-36"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="">All roles</option>
          <option value="owner">Owner</option>
          <option value="admin">Admin</option>
          <option value="user">User</option>
        </select>
        <select
          className="select select-sm w-36"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
        <select
          className="select select-sm w-44"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="created">Newest first</option>
          <option value="seen">Last seen</option>
          <option value="logins">Most logins</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>

      {error && (
        <div role="alert" className="alert alert-error">
          {error}
        </div>
      )}

      <div
        className={`bg-white rounded-xl shadow-sm overflow-x-auto ${loading ? "opacity-60" : ""}`}
      >
        <table className="table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th className="text-right">Sessions</th>
              <th className="text-right">Words</th>
              <th className="text-right">Best WPM</th>
              <th className="text-right">Logins</th>
              <th>Last seen</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((u) => (
              <tr key={u._id} className="hover:bg-base-200/60">
                <td>
                  <Link
                    to={`/owner/users/${u._id}`}
                    className="flex items-center gap-3"
                  >
                    <div className="avatar">
                      <div className="w-8 rounded-full bg-base-300">
                        {u.picture && (
                          <img
                            src={u.picture}
                            alt=""
                            referrerPolicy="no-referrer"
                          />
                        )}
                      </div>
                    </div>
                    <div className="leading-tight">
                      <div className="font-semibold">{u.name || "—"}</div>
                      <div className="text-xs text-base-content/60">
                        {u.email}
                      </div>
                    </div>
                  </Link>
                </td>
                <td>
                  <span className={`badge badge-sm ${ROLE_BADGE[u.role]}`}>
                    {u.role}
                  </span>
                  {u.disabled && (
                    <span className="badge badge-sm badge-error ml-1">
                      disabled
                    </span>
                  )}
                </td>
                <td className="text-right">{num(u.stats.sessions)}</td>
                <td className="text-right">{num(u.stats.words)}</td>
                <td className="text-right">{u.stats.bestWpm || "—"}</td>
                <td className="text-right">{num(u.loginCount)}</td>
                <td className="whitespace-nowrap text-sm">
                  {timeAgo(u.lastSeenAt)}
                </td>
                <td className="whitespace-nowrap text-sm">
                  {new Date(u.createdAt).toLocaleDateString("en")}
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="text-center text-base-content/60 py-8"
                >
                  No users match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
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
