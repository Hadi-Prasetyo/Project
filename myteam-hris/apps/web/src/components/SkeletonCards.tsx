export function SkeletonCards({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="surface-card p-5 space-y-3">
          <div className="skeleton h-3.5 w-28" />
          <div className="skeleton h-8 w-20" />
          <div className="skeleton h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable() {
  return (
    <div className="surface-card p-5 space-y-3">
      <div className="skeleton h-5 w-48" />
      <div className="skeleton h-10 w-full" />
      <div className="skeleton h-10 w-full" />
      <div className="skeleton h-10 w-full" />
    </div>
  );
}
