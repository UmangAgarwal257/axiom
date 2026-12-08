import { Skeleton } from "@/components/ui/Skeleton";

export default function StudioLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2 border-b-2 border-ink-border pb-5">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    </div>
  );
}
