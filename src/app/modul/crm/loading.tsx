import { SkeletonTable } from "@/components/Skeleton";
import { Skeleton, SkeletonText } from "@/components/Skeleton";

export default function CrmLoading() {
  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <SkeletonText className="w-20 h-4 mb-6" />
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-12 w-12 rounded-2xl" />
          <div className="space-y-2">
            <SkeletonText className="w-40 h-6" />
            <SkeletonText className="w-28 h-3" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-32 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </header>
      <div className="flex gap-2 mb-5">
        <Skeleton className="h-9 w-24 rounded-lg" />
        <Skeleton className="h-9 w-24 rounded-lg" />
      </div>
      <SkeletonTable rows={12} cols={8} />
    </div>
  );
}
