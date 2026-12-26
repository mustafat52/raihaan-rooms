import { Bar } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading rooms" className="mx-auto max-w-7xl px-5 py-14 md:px-8">
      <Bar className="h-14 w-72" />
      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i}>
            <Bar className="aspect-[4/3] w-full rounded-2xl" />
            <Bar className="mt-4 h-6 w-1/2" />
            <Bar className="mt-2 h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
