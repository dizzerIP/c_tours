export default function SortableTh({ label, sortKey, sort, onSort }) {
  const direction = sort?.key === sortKey ? sort.dir : null;

  let ariaSort = 'none';

  if (direction === 'asc') {
    ariaSort = 'ascending';
  } else if (direction === 'desc') {
    ariaSort = 'descending';
  }

  let arrow = '↕';

  if (direction === 'asc') {
    arrow = '▲';
  } else if (direction === 'desc') {
    arrow = '▼';
  }

  return (
    <th aria-sort={ariaSort}>
      <button
        type="button"
        className={direction ? 'ct-sort ct-sort-active' : 'ct-sort'}
        onClick={() => onSort(sortKey)}
      >
        {label}

        <span className="ct-sort-arrow" aria-hidden="true">
          {arrow}
        </span>
      </button>
    </th>
  );
}