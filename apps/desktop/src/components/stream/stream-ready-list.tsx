import { SquadsReadyCardCheck } from "@/components/squads/squads-ready-card-check";
import type { StreamReadyRow } from "@/lib/stream-overlay/readiness";
import type { useStreamReadyRows } from "./use-stream-ready-rows";

type StreamReadyListProps = {
  rows: readonly StreamReadyRow[];
  checkOf: ReturnType<typeof useStreamReadyRows>["checkOf"];
};

export const StreamReadyList = ({ rows, checkOf }: StreamReadyListProps) => (
  <ul className='flex flex-col gap-3'>
    {rows.map((row) => (
      <SquadsReadyCardCheck check={checkOf(row)} key={row.id} />
    ))}
  </ul>
);
