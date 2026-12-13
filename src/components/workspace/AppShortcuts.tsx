import {
  CalendarDays,
  Mail,
  MessageCircle,
  HardDrive,
  Search,
  ArrowUpRight,
} from "lucide-react";

const apps = [
  ["Google", "https://www.google.com/", Search],
  ["Gmail", "https://mail.google.com/", Mail],
  ["WhatsApp", "https://web.whatsapp.com/", MessageCircle],
  [
    "Calendar",
    "https://calendar.google.com/",
    CalendarDays,
  ],
  ["Drive", "https://drive.google.com/", HardDrive],
] as const;

export function AppShortcuts({ compact = false }: { compact?: boolean }) {
  return (
    <nav
      aria-label="App shortcuts"
      className={
        compact
          ? "flex flex-wrap gap-1"
          : "flex flex-wrap justify-center gap-2 sm:gap-5 max-[380px]:gap-1"
      }
    >
      {apps.map(([name, href, Icon]) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          title={name + " · Opens in a new tab"}
          aria-label={name + " (opens in a new tab)"}
          className="group flex flex-col items-center gap-2 rounded-xl p-1 max-[380px]:px-0 text-xs max-[380px]:text-[10px] text-slate-200 hover:text-slate-50 focus-visible:outline-sky-300"
        >
          <span
            className={
              "bg-slate-900 border border-slate-800 text-slate-100 group-hover:bg-slate-800 relative grid place-items-center motion-safe:transition-transform motion-safe:group-hover:-translate-y-1 " +
              (compact ? "size-9 rounded-xl" : "size-12 max-[380px]:size-10 sm:size-14 rounded-2xl")
            }
          >
            <Icon aria-hidden size={compact ? 18 : 26} />
            {!compact && (
              <ArrowUpRight
                aria-hidden
                size={12}
                className="absolute right-1 top-1"
              />
            )}
          </span>
          {!compact && name}
        </a>
      ))}
    </nav>
  );
}
