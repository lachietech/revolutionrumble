import { Icon } from "./Icon.jsx";

export function Resource({ resource, children }) {
  if (resource.loading)
    return (
      <div className="loading" role="status">
        <span className="spinner" /> Loading tour information…
      </div>
    );
  if (resource.error)
    return (
      <div className="empty">
        <Icon name="pin" />
        <h2>We couldn’t load this.</h2>
        <p>{resource.error.message}</p>
        <button className="button secondary" onClick={resource.reload}>
          Try again
        </button>
      </div>
    );
  return children;
}
