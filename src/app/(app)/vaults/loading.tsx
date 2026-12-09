export default function VaultsLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-4 w-28 rounded bg-muted" />
      <div className="h-9 w-48 rounded bg-muted" />
      <div className="h-4 w-96 max-w-full rounded bg-muted" />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <div className="panel h-48" />
        <div className="panel h-48" />
        <div className="panel h-48" />
      </div>
    </div>
  )
}
