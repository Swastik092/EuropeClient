function AdminDataTable({
  columns,
  rows,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search…',
  emptyMessage = 'No results.',
  onEdit,
  onDelete,
}) {
  return (
    <div className="space-y-4">
      <div className="relative">
        <label htmlFor="admin-table-search" className="sr-only">
          Search table
        </label>
        <input
          id="admin-table-search"
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full rounded-gym border border-white/15 bg-black/40 px-4 py-2.5 text-sm text-white outline-none ring-brand-accent/40 transition placeholder:text-white/35 focus:border-brand-accent focus:ring-2"
        />
      </div>

      <div className="overflow-x-auto rounded-gym border border-white/10">
        <table className="min-w-full divide-y divide-white/10 text-left text-sm">
          <thead className="bg-black/50">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-strong text-brand-accent"
                >
                  {col.header}
                </th>
              ))}
              <th
                scope="col"
                className="whitespace-nowrap px-4 py-3 text-right text-xs font-bold uppercase tracking-strong text-brand-accent"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 bg-zinc-950/80">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-4 py-10 text-center text-sm text-white/50"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-brand-accent/5">
                  {columns.map((col) => (
                    <td key={col.key} className="whitespace-nowrap px-4 py-3 text-white/90">
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit?.(row)}
                        className="rounded-md border border-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white transition hover:border-brand-accent hover:text-brand-accent"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete?.(row)}
                        className="rounded-md border border-red-500/30 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-red-400 transition hover:border-red-400 hover:bg-red-500/10"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default AdminDataTable
