import React, { useId } from "react";

export function Field({ label, children, hint, className = "", ...props }) {
  const id = useId();
  return (
    <label className={`field ${className}`} htmlFor={id}>
      <span>{label}</span>
      {children ? (
        React.cloneElement(children, {
          id,
          "aria-describedby": hint ? `${id}-hint` : undefined,
        })
      ) : (
        <input
          id={id}
          {...props}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
      )}{" "}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </label>
  );
}
