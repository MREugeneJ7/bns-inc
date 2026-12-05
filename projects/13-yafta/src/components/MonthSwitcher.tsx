import { AppLink as Link } from "@/components/AppLink";
import { Icon } from "./Icons";
import { currentMonthKey, monthLabel, shiftMonth } from "@/lib/format";

export function MonthSwitcher({
  month,
  basePath,
  keep = {},
}: {
  month: string;
  basePath: string;
  keep?: Record<string, string | number | null | undefined>;
}) {
  const href = (target: string) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(keep)) {
      if (value !== null && value !== undefined && value !== "") params.set(key, String(value));
    }
    params.set("m", target);
    return `${basePath}?${params.toString()}`;
  };
  const isCurrent = month === currentMonthKey();

  return (
    <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
      <Link
        href={href(shiftMonth(month, -1))}
        className="grid h-7 w-7 place-items-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
        aria-label="Mes anterior"
      >
        <Icon name="left" className="h-4 w-4" />
      </Link>
      <Link
        href={href(currentMonthKey())}
        className="min-w-[124px] rounded-lg px-2 py-1 text-center text-xs font-semibold text-white/85 transition hover:bg-white/10"
        title={isCurrent ? "Mes actual" : "Volver al mes actual"}
      >
        {monthLabel(month)}
        {!isCurrent && <span className="ml-1 text-[10px] font-normal text-brand-300">↺</span>}
      </Link>
      <Link
        href={href(shiftMonth(month, 1))}
        className="grid h-7 w-7 place-items-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
        aria-label="Mes siguiente"
      >
        <Icon name="right" className="h-4 w-4" />
      </Link>
    </div>
  );
}
