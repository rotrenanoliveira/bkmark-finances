export default function Loading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 w-48 rounded-lg bg-muted" />
      <div className="h-4 w-72 rounded bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-36 rounded-2xl bg-muted" />
        <div className="h-36 rounded-2xl bg-muted" />
        <div className="h-36 rounded-2xl bg-muted" />
        <div className="h-36 rounded-2xl bg-muted" />
      </div>
      <div className="h-80 rounded-2xl bg-muted" />
    </div>
  )
}
