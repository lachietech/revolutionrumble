import { Icon } from "./Icon.jsx";

export function Search({ value, onChange, placeholder = "Search bowlers…" }) {
  return (
    <label className="search">
      <Icon name="search" />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
