import { Button } from './Button';

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  limit,
}) {
  if (!totalPages || totalPages <= 1) return null;

  const maxVisible = 5;
  const half = Math.floor(maxVisible / 2);

  let start = Math.max(1, currentPage - half);
  let end = Math.min(totalPages, start + maxVisible - 1);

  if (end - start + 1 < maxVisible) {
    start = Math.max(1, end - maxVisible + 1);
  }

  const pages = [];
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }

  const from = (currentPage - 1) * limit + 1;
  const to = Math.min(totalItems, currentPage * limit);

  return (
    <div className="mt-4 flex items-center justify-between gap-4 text-sm text-gray-600">
      <p>
        Showing <span className="font-semibold">{from}</span>–
        <span className="font-semibold">{to}</span> of{' '}
        <span className="font-semibold">{totalItems}</span>
      </p>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          Prev
        </Button>
        {pages.map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            className={`mx-0.5 rounded-md px-3 py-1 text-sm ${
              page === currentPage
                ? 'bg-brand.blue text-black'
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            {page}
          </button>
        ))}
        <Button
          variant="ghost"
          size="sm"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}


