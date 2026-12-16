import { SkeletonTable } from "@/components/Skeleton";
import { Skeleton, SkeletonText } from "@/components/Skeleton";

export default function SiparisLoading() {
  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <SkeletonText className="w-20 h-4 mb-6" />
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-12 w-12 rounded-2xl" />
          <div className="space-y-2">
            <SkeletonText className="w-32 h-6" />
            <SkeletonText className="w-24 h-3" />
          </div>
        </div>
        <Skeleton className="h-10 w-36 rounded-lg" />
      </header>
      <Skeleton className="h-10 w-80 rounded-lg mb-5" />
      <SkeletonTable rows={10} cols={7} />
    </div>
  );
}
