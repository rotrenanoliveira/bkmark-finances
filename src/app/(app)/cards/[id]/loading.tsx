export default function CardDetailLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-4 w-24 rounded bg-muted" />
      <div className="space-y-2">
        <div className="h-8 w-52 rounded-lg bg-muted" />
        <div className="h-4 w-72 rounded bg-muted" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-36 rounded-2xl bg-muted" />
        <div className="h-36 rounded-2xl bg-muted" />
        <div className="h-36 rounded-2xl bg-muted" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-80 rounded-2xl bg-muted" />
        <div className="h-80 rounded-2xl bg-muted" />
      </div>
      <div className="h-[420px] rounded-2xl bg-muted" />
    </div>
  )
}
