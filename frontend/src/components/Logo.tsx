import { SearchIcon } from "./icons";

export function Logo() {
  return (
    <span className="logo">
      <span className="logo-mark">
        <SearchIcon size={18} />
      </span>
      FindIt
    </span>
  );
}
