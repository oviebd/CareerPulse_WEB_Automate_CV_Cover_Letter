/** Shown for a moment while a page opens. */
export function PageLoading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="cp-wait h-32 max-w-[560px]" />
      <div className="cp-wait mt-10 h-80" />
    </div>
  );
}
