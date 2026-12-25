export default function FilterSelect({ label, value, onChange, options, allLabel = 'All' }) {
  return (
    <label className="filter-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="All">{allLabel}</option>
        {(options || []).map((option) => {
          const key = typeof option === 'object' ? option.value : option
          const text = typeof option === 'object' ? option.label : option
          return <option key={key} value={key}>{text}</option>
        })}
      </select>
    </label>
  )
}
