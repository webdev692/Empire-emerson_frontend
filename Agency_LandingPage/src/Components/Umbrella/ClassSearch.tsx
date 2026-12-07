import { intakeHref } from '../../../../shared/development-preview';
import { classLocalDate, getNextClassSession, formatNextClassDate, buildClassCalendarLink } from '../../../../shared/class-sessions';
import { publicForms } from '../../../../shared/public-intake';
import React, { useState } from "react";
import { Zap, Calendar, Clock, X, GraduationCap, ArrowRight } from "lucide-react";
import type { ClassItem } from "../data/classData";

// ── Constants ─────────────────────────────────────────────────────────────────

const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAY_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const DAY_FULL = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
type SessionType = "today" | "tomorrow" | "soon" | "later";
function sessionStatus(item: ClassItem): { label: string; type: SessionType } {
  const now = new Date();
  const session = getNextClassSession(item, now);
  const days = Math.round((Date.parse(session.localDate) - Date.parse(classLocalDate(now,item.timezone))) / 86400000);
  if (days === 0) return {label:"Today",type:"today"};
  if (days === 1) return {label:"Tomorrow",type:"tomorrow"};
  return {label:formatNextClassDate(item,now),type:days<=3?"soon":"later"};
}
function priceLabel(price: number) { return price === 0 ? "FREE" : "$" + price + " USD"; }

// ── Session badge ─────────────────────────────────────────────────────────────

const BADGE_STYLE: Record<SessionType, string> = {
  today:    "bg-green-500 text-white",
  tomorrow: "bg-[#C9A84C] text-[#0A1128]",
  soon:     "bg-[#4B1E91]/10 text-[#4B1E91]",
  later:    "bg-neutral-100 text-neutral-500",
};

function SessionBadge({ item }: { item: ClassItem }) {
  const { label, type } = sessionStatus(item);
  const icon = type === "today" ? <Zap className="inline mr-1 text-yellow-400" size={16} /> : type === "tomorrow" ? <Calendar className="inline mr-1" size={16} /> : null;
  return (
    <span className={`inline-block px-2 py-0.5 font-mono text-xs uppercase tracking-wider font-bold ${BADGE_STYLE[type]}`}>
      {icon}{label}
    </span>
  );
}

// ── Weekly timeline ───────────────────────────────────────────────────────────

interface WeeklyTimelineProps {
  classes: ClassItem[];
  activeDay: string | null;
  onDayClick: (day: string | null) => void;
}

function WeeklyTimeline({ classes, activeDay, onDayClick }: WeeklyTimelineProps) {
  const today = new Date(`${classLocalDate()}T00:00:00Z`);
  // Sunday of this week
  const weekStart = new Date(today);
  weekStart.setUTCDate(today.getUTCDate() - today.getUTCDay());

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + i);
    const dayName    = DAY_FULL[d.getUTCDay()];
    const classCount = classes.filter((c) => c.day === dayName).length;
    const isToday    = d.getTime() === today.getTime();
    const isPast     = d < today;
    return { date: d, dayName, classCount, isToday, isPast };
  });

  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekStart.getUTCDate() + 6);
  const weekLabel =
    MONTH_SHORT[weekStart.getUTCMonth()] === MONTH_SHORT[weekEnd.getUTCMonth()]
      ? `${MONTH_SHORT[weekStart.getUTCMonth()]} ${weekStart.getUTCDate()} – ${weekEnd.getUTCDate()}, ${today.getUTCFullYear()}`
      : `${MONTH_SHORT[weekStart.getUTCMonth()]} ${weekStart.getUTCDate()} – ${MONTH_SHORT[weekEnd.getUTCMonth()]} ${weekEnd.getUTCDate()}, ${today.getUTCFullYear()}`;

  return (
    <div className="bg-white mb-8 border border-[#4B1E91]/20 overflow-hidden">
      {/* Header */}
      <div className="flex justify-between items-center bg-[#0A1128] px-4 py-2.5">
        <div>
          <p className="font-mono text-[#C9A84C] text-xs uppercase tracking-widest">
            Weekly Schedule
          </p>
          <p className="font-mono text-white/50 text-xs">Week of {weekLabel}</p>
        </div>
        {activeDay && (
          <button
            onClick={() => onDayClick(null)}
            className="font-mono text-white/40 hover:text-white text-xs uppercase tracking-wider transition-colors"
          >
            <>Clear filter <X className="inline ml-1" size={16} /></>
          </button>
        )}
      </div>

      {/* Day columns */}
      <div className="grid grid-cols-7 divide-x divide-neutral-100">
        {days.map(({ date, dayName, classCount, isToday, isPast }) => {
          const isActive = activeDay === dayName;
          return (
            <button
              key={dayName}
              onClick={() => classCount > 0 ? onDayClick(isActive ? null : dayName) : undefined}
              disabled={classCount === 0}
              className={`flex flex-col items-center py-3 px-1 transition-colors duration-150 ${
                isActive   ? "bg-[#4B1E91] text-white" :
                isToday    ? "bg-[#C9A84C]/12" :
                isPast     ? "bg-neutral-50 cursor-default" :
                classCount > 0 ? "hover:bg-[#4B1E91]/5 cursor-pointer" : "cursor-default"
              }`}
            >
              <span className={`font-mono text-xs uppercase tracking-wider mb-1 ${
                isActive ? "text-white/70" :
                isPast   ? "text-neutral-300" :
                isToday  ? "text-[#C9A84C] font-bold" : "text-neutral-400"
              }`}>
                {DAY_SHORT[date.getUTCDay()]}
              </span>
              <span className={`font-bold text-sm leading-none mb-1 ${
                isActive ? "text-white" :
                isPast   ? "text-neutral-300" :
                isToday  ? "text-[#C9A84C]" : "text-[#0A1128]"
              }`}>
                {date.getUTCDate()}
              </span>
              {classCount > 0 ? (
                <span className={`font-mono text-xs mt-0.5 ${
                  isActive ? "text-white/70" :
                  isPast   ? "text-neutral-300" :
                  isToday  ? "text-[#C9A84C]" : "text-neutral-400"
                }`}>
                  {classCount}
                </span>
              ) : (
                <span className="mt-0.5 text-neutral-200 text-xs">–</span>
              )}
              {isToday && !isActive && (
                <span className="bg-[#C9A84C] mt-1 rounded-full w-1.5 h-1.5" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// �──────�──────────────────

// ── ClassCard ─────────────────────────────────────────────────────────────────

interface ClassCardProps { item: ClassItem; }

function ClassCard({ item }: ClassCardProps) {
  const isFree = item.price === 0;
  const isIntensive = item.price === 20;

  const badgeStyle: React.CSSProperties = isFree
    ? { background: "#C9A84C", color: "#0A1128", borderColor: "#C9A84C" }
    : isIntensive
    ? { background: "#0A1128", color: "#C9A84C", borderColor: "#0A1128" }
    : { background: "#4B1E91", color: "#ffffff", borderColor: "#4B1E91" };

  const buttonCls = isFree
    ? "bg-[#C9A84C] text-[#0A1128] hover:bg-[#b8933e]"
    : "bg-[#4B1E91] text-white hover:bg-[#3d1778]";

  return (
    <div className="flex flex-col bg-white hover:shadow-sm border border-neutral-100 hover:border-[#4B1E91]/25 transition-all duration-200">
      <div className="flex flex-col flex-1 p-6">

        {/* Theme row */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="flex justify-center items-center bg-[#4B1E91]/10 w-7 h-7 shrink-0">
              <GraduationCap size={13} className="text-[#4B1E91]" />
            </div>
            <span className="font-mono text-[#C9A84C] text-xs uppercase tracking-widest line-clamp-1">
              {item.theme}
            </span>
          </div>
          <span
            className="shrink-0 px-2 py-0.5 font-mono font-bold text-xs uppercase tracking-wider"
            style={badgeStyle}
          >
            {priceLabel(item.price)}
          </span>
        </div>

        {/* Title */}
        <h3 className="mb-2 font-heading font-bold text-[#0A1128] text-xl leading-snug">
          {item.title}
        </h3>

        {/* Description */}
        <p className="flex-1 mb-4 font-body text-neutral-500 text-sm leading-relaxed line-clamp-3">
          {item.description}
        </p>

        {/* Schedule */}
        <div className="mb-4 pl-3 border-l-2 border-[#4B1E91]/25">
          <p className="mb-1 font-mono text-[#4B1E91]/50 text-xs uppercase tracking-wider">Schedule</p>
          <div className="flex items-center gap-2 font-body text-[#0A1128] text-sm mb-0.5">
            <Calendar size={11} className="text-[#4B1E91] shrink-0" />
            <span>{item.day} · {formatNextClassDate(item)}</span>
          </div>
          <div className="flex items-center gap-2 font-body text-[#0A1128] text-sm">
            <Clock size={11} className="text-[#4B1E91] shrink-0" />
            <span>{item.time}</span>
          </div>
        </div>

        {/* Session badge */}
        <div className="mb-5">
          <SessionBadge item={item} />
        </div>

        {/* Registration is completed and confirmed by Eventbrite. */}
        <div className="mt-auto space-y-3">
          <a href={intakeHref(item.registrationUrl)} target="_blank" rel="noopener noreferrer" className={"flex items-center justify-center gap-2 px-4 py-3 font-mono text-xs uppercase tracking-wider transition-colors duration-200 " + buttonCls}>
            Register on Eventbrite <ArrowRight size={11} />
          </a>
          <a href={buildClassCalendarLink(item)} target="_blank" rel="noopener noreferrer" className="block font-mono text-[#4B1E91] text-xs underline">Add next session to calendar</a>
          {item.price > 0 && <a href={intakeHref(publicForms.feeWaiver)} target="_blank" rel="noopener noreferrer" className="block font-mono text-[#4B1E91] text-xs underline">Request a fee waiver</a>}
          <p className="text-neutral-500 text-xs">Calendar reminders and fee-waiver requests do not confirm a ticket.</p>
        </div>
      </div>
    </div>
  );
}
// ── ClassSearch ───────────────────────────────────────────────────────────────

interface ClassSearchProps {
  classes: ClassItem[];
  showTodayFilter?: boolean;
}

const ClassSearch: React.FC<ClassSearchProps> = ({ classes, showTodayFilter = true }) => {
  const [searchTerm, setSearchTerm]       = useState("");
  const [activeFilter, setActiveFilter]   = useState("all");
  const [activeTheme, setActiveTheme]     = useState<string | null>(null);
  const [activeDayFilter, setActiveDayFilter] = useState<string | null>(null);
  const uniqueThemes = Array.from(new Set(classes.map((c) => c.theme)));

  const filtered = classes
    .filter((item) => {
      if (activeFilter === "free"      && !item.ticketType.toLowerCase().includes("free"))      return false;
      if (activeFilter === "workshop"  && !item.ticketType.toLowerCase().includes("workshop"))  return false;
      if (activeFilter === "intensive" && !item.ticketType.toLowerCase().includes("intensive")) return false;
      if (activeFilter === "today" && sessionStatus(item).type !== "today")               return false;
      if (activeDayFilter && item.day !== activeDayFilter)                                      return false;
      if (activeTheme && item.theme !== activeTheme)                                            return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => getNextClassSession(a).start.getTime() - getNextClassSession(b).start.getTime());

  const tierButtons = [
    { id: "all",       label: `All ${classes.length} Classes` },
    ...(showTodayFilter ? [{ id: "today", label: "Today", icon: <Zap className="inline mr-1" size={16} /> }] : []),
    { id: "free",      label: "Free" },
    { id: "workshop",  label: "$10 Workshops" },
    { id: "intensive", label: "$20 Intensives" },
  ];

  return (
    <>
      {/* ── Weekly Timeline ── */}
      {showTodayFilter && (
        <WeeklyTimeline
          classes={classes}
          activeDay={activeDayFilter}
          onDayClick={setActiveDayFilter}
        />
      )}

      {/* ── Filters ── */}
      <div className="space-y-6 mb-10">
        <div className="flex lg:flex-row flex-col justify-between lg:items-end gap-6">
          {/* Search */}
          <div className="w-full lg:max-w-md">
            <label htmlFor="legacy-class-search" className="block mb-2 font-mono text-[#4B1E91] text-xs uppercase tracking-wider">
              Search By Title or Content
            </label>
            <div className="relative">
              <input
                id="legacy-class-search"
                type="search"
                placeholder="Type to search classes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="px-4 py-2.5 border border-neutral-200 focus:border-[#C9A84C] focus:outline-none focus:ring-[#C9A84C] focus:ring-2 w-full font-mono text-xs transition-colors placeholder-neutral-300"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear class search"
                  className="top-2.5 right-3 absolute font-mono text-neutral-400 hover:text-[#4B1E91] text-xs"
                >
                
                </button>
              )}
            </div>
          </div>

          {/* Tier filter */}
          <div className="w-full lg:w-auto">
            <label className="block mb-2 font-mono text-[#4B1E91] text-xs uppercase tracking-wider">
              Filter by Access Tier
            </label>
            <div className="flex flex-wrap gap-2">
              {tierButtons.map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => setActiveFilter(btn.id)}
                  className={`px-3 py-1.5 border font-mono text-xs transition-colors duration-150 ${
                    activeFilter === btn.id
                      ? "bg-[#4B1E91] text-white border-[#4B1E91]"
                      : "bg-white text-neutral-500 border-neutral-200 hover:border-[#4B1E91] hover:text-[#4B1E91]"
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Theme filter */}
        {uniqueThemes.length > 1 && (
          <div className="pt-4 border-[#4B1E91]/10 border-t">
            <label className="block mb-2 font-mono text-[#4B1E91] text-xs uppercase tracking-wider">
              Filter by Learning Theme
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setActiveTheme(null)}
                className={`px-3 py-1 text-xs font-mono border rounded-full transition-colors ${
                  activeTheme === null
                    ? "bg-[#C9A84C] text-[#0A1128] border-[#C9A84C] font-bold"
                    : "bg-white text-neutral-500 border-neutral-200 hover:border-[#C9A84C] hover:text-[#0A1128]"
                }`}
              >
                All Themes
              </button>
              {uniqueThemes.map((theme) => (
                <button
                  key={theme}
                  onClick={() => setActiveTheme(theme)}
                  className={`px-3 py-1 text-xs font-mono border rounded-full transition-colors ${
                    activeTheme === theme
                      ? "bg-[#C9A84C] text-[#0A1128] border-[#C9A84C] font-bold"
                      : "bg-white text-neutral-500 border-neutral-200 hover:border-[#C9A84C] hover:text-[#0A1128]"
                  }`}
                >
                  {theme}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active filter summary bar */}
        {(searchTerm || activeFilter !== "all" || activeTheme || activeDayFilter) && (
          <div className="flex justify-between items-center bg-[#4B1E91]/5 px-4 py-2.5 border border-[#4B1E91]/15 font-mono text-xs">
            <p className="text-neutral-600">
              Found <span className="font-bold text-[#4B1E91]">{filtered.length}</span> result{filtered.length !== 1 ? "s" : ""}
              {activeFilter === "today" && " for today"}
              {activeDayFilter && ` for ${activeDayFilter}`}
            </p>
            <button
              onClick={() => { setSearchTerm(""); setActiveFilter("all"); setActiveTheme(null); setActiveDayFilter(null); }}
              className="font-bold text-red-400 text-xs hover:underline uppercase"
            >
              <>Clear All <X className="inline ml-1" size={16} /></>
            </button>
          </div>
        )}
      </div>

      {/* ── Class Grid ── */}
      {filtered.length > 0 ? (
        <div className="gap-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <ClassCard
              key={item.id}
              item={item}
            />
          ))}
        </div>
      ) : (
        <div className="py-16 border border-[#C9A84C]/30 border-dashed text-center">
          <p className="mb-3 font-mono text-neutral-400 text-sm">No classes match your current filters.</p>
          <button
            onClick={() => { setSearchTerm(""); setActiveFilter("all"); setActiveTheme(null); }}
            className="font-mono text-[#4B1E91] hover:text-[#C9A84C] text-xs underline uppercase"
          >
            Reset Filters
          </button>
        </div>
      )}

    </>
  );
};

export default ClassSearch;
