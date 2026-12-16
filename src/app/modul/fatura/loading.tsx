import { SkeletonTable } from "@/components/Skeleton";
import { Skeleton, SkeletonText } from "@/components/Skeleton";

export default function FaturaLoading() {
  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-6 md:px-8 md:py-10">
      <SkeletonText className="w-20 h-4 mb-6" />
      <header className="mb-6 flex items-center gap-3">
        <Skeleton className="h-12 w-12 rounded-2xl" />
        <div className="space-y-2">
          <SkeletonText className="w-36 h-6" />
          <SkeletonText className="w-20 h-3" />
        </div>
      </header>
      <SkeletonTable rows={10} cols={9} />
    </div>
  );
}
