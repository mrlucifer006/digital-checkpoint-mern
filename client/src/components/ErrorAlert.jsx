// Shows an ApiError (or any Error). Lists field-level details when the server sent them.
export default function ErrorAlert({ error, onRetry }) {
  if (!error) return null;
  const details = error.details || [];

  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
    >
      <p className="font-medium">{error.message || 'Something went wrong'}</p>
      {details.length > 0 && (
        <ul className="mt-1 list-inside list-disc">
          {details.map((d, i) => (
            <li key={i}>{d.message}</li>
          ))}
        </ul>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 font-semibold underline">
          Try again
        </button>
      )}
    </div>
  );
}
