export default function Pager({ page, pages, total, onPage }) {
  return (
    <div className="flex items-center justify-between text-sm text-base-content/70 pt-4">
      <span>{total.toLocaleString("en")} results</span>
      <div className="join">
        <button
          className="join-item btn btn-sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          «
        </button>
        <span className="join-item btn btn-sm btn-ghost pointer-events-none">
          {page} / {pages}
        </span>
        <button
          className="join-item btn btn-sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          »
        </button>
      </div>
    </div>
  );
}
