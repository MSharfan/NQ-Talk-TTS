export default function Alert({ message, action, actionLabel, onDismiss }) {
  if (!message) return null;
  return (
    <div className="alert" role="alert">
      <p>{message}</p>
      <div className="alert-actions">
        {action && (
          <button type="button" className="link-btn" onClick={action}>
            {actionLabel}
          </button>
        )}
        {onDismiss && (
          <button type="button" className="link-btn" onClick={onDismiss}>
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
