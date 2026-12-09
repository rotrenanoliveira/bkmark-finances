export function PageHeading({
  title,
  subtitle,
  action,
  eyebrow = 'PERSONAL FINANCE',
}: {
  title: string
  subtitle: string
  action?: React.ReactNode
  eyebrow?: string
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="eyebrow mb-2">{eyebrow}</p>
        <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-[30px]">{title}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </div>
  )
}
