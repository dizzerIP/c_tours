export default function Select({
  id,
  value,
  options = [],
  onChange,
  placeholder,
  disabled,
  'aria-label': ariaLabel
}) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      disabled={disabled}
      value={value === null || value === undefined ? '' : String(value)}
      onChange={(event) => {
        const found = options.find(
          (option) => String(option.value) === event.target.value
        );

        onChange(found ? found.value : event.target.value);
      }}
    >
      {placeholder && <option value="">{placeholder}</option>}

      {options.map((option) => (
        <option key={String(option.value)} value={String(option.value)}>
            {option.hint ? `${option.label} — ${option.hint}` : option.label}
        </option>
      ))}
    </select>
  );
}