"use client";

import { useState } from "react";
import { PLACES, type Place } from "@/lib/places";
import WalkRuler from "./WalkRuler";

const GROUPS: { key: string; label: string; kinds: Place["kind"][] }[] = [
  { key: "all", label: "Everything", kinds: [] },
  { key: "masjid", label: "Masjids", kinds: ["Masjid"] },
  { key: "hall", label: "Halls", kinds: ["Hall"] },
  { key: "study", label: "School and Jamea", kinds: ["School", "Jamea"] },
  { key: "other", label: "Other", kinds: ["Landmark", "Ziyarat", "Shopping"] },
];

const BANDS: { title: string; test: (m: number) => boolean }[] = [
  { title: "Within a minute", test: (m) => m <= 1 },
  { title: "2 to 3 minutes", test: (m) => m >= 2 && m <= 3 },
  { title: "About 5 minutes", test: (m) => m >= 4 },
];

export default function NearbyExplorer() {
  const [g, setG] = useState("all");
  const group = GROUPS.find((x) => x.key === g)!;
  const measured = PLACES.filter((p) => p.walkMins !== null && (group.kinds.length === 0 || group.kinds.includes(p.kind)));

  return (
    <div>
      <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div role="tablist" aria-label="Type of place" className="flex w-max gap-1 border-b border-line">
          {GROUPS.map((x) => {
            const n = PLACES.filter((p) => p.walkMins !== null && (x.kinds.length === 0 || x.kinds.includes(p.kind))).length;
            if (n === 0) return null;
            return (
              <button
                key={x.key}
                role="tab"
                aria-selected={g === x.key}
                onClick={() => setG(x.key)}
                className={`-mb-px min-h-11 whitespace-nowrap border-b-2 px-3.5 text-sm font-medium transition-colors md:min-h-12 md:px-4 md:text-[15px] ${
                  g === x.key ? "border-ink text-ink" : "border-transparent text-slate hover:text-ink"
                }`}
              >
                {x.label} <span className="text-slate">{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2">
        {BANDS.map((band) => {
          const list = measured.filter((p) => band.test(p.walkMins!));
          if (list.length === 0) return null;
          return (
            <section key={band.title} className="mt-7 md:mt-8">
              <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[1.4rem] md:text-3xl">
                {band.title}
                <span className="text-base text-slate">
                  {list.length} place{list.length === 1 ? "" : "s"}
                </span>
              </h2>
              <WalkRuler places={list} showOrigin={false} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
