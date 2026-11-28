import { Icon } from "./Icon.jsx";

export function Empty({ title = "Nothing here yet", children, action }) {
  return (
    <div className="empty">
      <Icon name="trophy" />
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}
