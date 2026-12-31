import { Skeleton } from "@/components/ui/skeleton"

export function Loading() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Загрузка данных…</span>
      <Skeleton className="h-10 w-64 max-w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
