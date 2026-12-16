import Select from './Select';

export default function SortBar({
  columns,
  sort,
  onChange,
  always = false,
  id = 'sort-by'
}) {
  const options = [
    { value: '', label: 'Без сортировки' },
    ...columns.map((column) => ({
      value: column.key,
      label: column.label
    }))
  ];

  return (
    <div className={always ? 'ct-sortbar' : 'ct-sortbar ct-sortbar-table'}>
      <div className="ct-field">
        <label htmlFor={id}>Сортировка</label>

        <Select
          id={id}
          value={sort?.key ?? ''}
          options={options}
          onChange={(key) =>
            onChange(key ? { key, dir: sort?.dir ?? 'asc' } : null)
          }
        />
      </div>

      <button
        type="button"
        className="ct-btn ct-btn-ghost"
        disabled={!sort}
        onClick={() =>
          onChange({ key: sort.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' })
        }
      >
        {sort?.dir === 'desc' ? 'По убыванию ↓' : 'По возрастанию ↑'}
      </button>
    </div>
  );
}