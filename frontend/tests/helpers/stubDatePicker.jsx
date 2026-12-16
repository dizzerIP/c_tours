export default function DatePicker({ id, value, onChange, min, max }) {
  return (
    <input
      id={id}
      type="date"
      min={min}
      max={max}
      value={value || ''}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}