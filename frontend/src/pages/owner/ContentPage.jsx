import { useRef, useState } from "react";
import { Link } from "react-router";
import api, { errMsg } from "../../api/client.js";
import Spinner from "../../components/Spinner.jsx";
import useApi from "../../hooks/useApi.js";
import { num } from "../../utils/format.js";

export default function ContentPage() {
  const { data, error, reload } = useApi("/owner/content");
  const [target, setTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const dialog = useRef(null);

  const ask = (c) => {
    setTarget(c);
    setActionError("");
    dialog.current?.showModal();
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await api.delete(`/owner/content/${target._id}`);
      dialog.current?.close();
      await reload();
    } catch (e) {
      setActionError(errMsg(e));
    } finally {
      setDeleting(false);
    }
  };

  if (error)
    return (
      <div role="alert" className="alert alert-error">
        {error}
      </div>
    );
  if (!data) return <Spinner />;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Collection</th>
              <th>Created by</th>
              <th className="text-right">Sets</th>
              <th className="text-right">Learners</th>
              <th className="text-right">Completed</th>
              <th className="text-right">Sessions</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c._id}>
                <td>
                  <Link
                    to={`/collections/${c._id}`}
                    className="font-semibold link link-hover"
                  >
                    {c.title}
                  </Link>
                  <div className="text-xs text-base-content/50">
                    {new Date(c.createdAt).toLocaleDateString("en")}
                  </div>
                </td>
                <td className="text-sm">
                  {c.createdBy?.name || c.createdBy?.email || "—"}
                </td>
                <td className="text-right">{c.setsCount}</td>
                <td className="text-right">{num(c.learners)}</td>
                <td className="text-right">{num(c.completed)}</td>
                <td className="text-right">{num(c.sessions)}</td>
                <td className="text-right">
                  <button
                    className="btn btn-xs btn-error btn-outline"
                    onClick={() => ask(c)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {data.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="text-center text-base-content/60 py-8"
                >
                  No collections yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <dialog ref={dialog} className="modal">
        <div className="modal-box bg-white">
          <h3 className="font-headline text-2xl">Delete “{target?.title}”?</h3>
          <p className="py-3 text-sm text-base-content/70">
            This permanently removes the collection, its {target?.setsCount}{" "}
            sets and the progress of {target?.learners} learner(s). Their
            practice history on the dashboard is kept.
          </p>
          {actionError && <p className="text-sm text-error">{actionError}</p>}
          <div className="modal-action">
            <form method="dialog">
              <button className="btn btn-ghost">Cancel</button>
            </form>
            <button
              className="btn btn-error"
              disabled={deleting}
              onClick={remove}
            >
              {deleting && (
                <span className="loading loading-spinner loading-sm" />
              )}{" "}
              Delete
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>
    </div>
  );
}
