export function Notice({ message }) {
  return message ? (
    <div
      className={`notice ${message.type || "error"}`}
      role={message.type === "success" ? "status" : "alert"}
    >
      {message.text}
    </div>
  ) : null;
}
