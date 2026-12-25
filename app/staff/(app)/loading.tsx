import { ListSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-6">
      <ListSkeleton />
    </div>
  );
}
