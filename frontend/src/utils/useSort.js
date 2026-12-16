import { useMemo, useState } from 'react';

const collator = new Intl.Collator('ru', {
  numeric: true,
  sensitivity: 'base'
});

function isEmpty(value) {
  return (
    value === null ||
    value === undefined ||
    value === '' ||
    (typeof value === 'number' && Number.isNaN(value))
  );
}

function compareValues(a, b) {
  const left = typeof a === 'boolean' ? Number(a) : a;
  const right = typeof b === 'boolean' ? Number(b) : b;

  if (typeof left === 'number' && typeof right === 'number') {
    return left - right;
  }

  return collator.compare(String(left), String(right));
}

export function useSort(rows, accessors = {}) {
  const [sort, setSort] = useState(null);

  const sorted = useMemo(() => {
    if (!sort) {
      return rows;
    }

    const read = accessors[sort.key] ?? ((row) => row[sort.key]);
    const factor = sort.dir === 'desc' ? -1 : 1;

    return [...rows].sort((first, second) => {
      const a = read(first);
      const b = read(second);
      const aEmpty = isEmpty(a);
      const bEmpty = isEmpty(b);

      if (aEmpty || bEmpty) {
        if (aEmpty && bEmpty) {
          return 0;
        }

        return aEmpty ? 1 : -1;
      }

      return factor * compareValues(a, b);
    });
  }, [rows, sort, accessors]);

  function toggle(key) {
    setSort((current) => {
      if (!current || current.key !== key) {
        return { key, dir: 'asc' };
      }

      return current.dir === 'asc' ? { key, dir: 'desc' } : null;
    });
  }

  return { sorted, sort, toggle, setSort };
}