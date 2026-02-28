import { SkeletonTableRow } from './Skeleton';
import { EmptyState } from './EmptyState';

export function Table({
  columns,
  data,
  loading = false,
  emptyMessage = 'No data found',
  onRowClick,
}) {
  if (!loading && (!data || data.length === 0)) {
    return <EmptyState title="No records" message={emptyMessage} />;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white">
      <table className="min-w-full divide-y divide-gray-100">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {loading
            ? Array.from({ length: 5 }).map((_, idx) => (
                // eslint-disable-next-line react/no-array-index-key
                <SkeletonTableRow key={idx} columns={columns.length} />
              ))
            : data.map((row) => (
                <tr
                  key={row.id || JSON.stringify(row)}
                  className={
                    onRowClick
                      ? 'cursor-pointer hover:bg-gray-50'
                      : 'hover:bg-gray-50'
                  }
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className="whitespace-nowrap px-4 py-3 text-sm text-gray-700"
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}

