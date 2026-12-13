/**
 * PATTERN: Strategy — date presentation is a strategy. Components request
 * `dates.formatDate()` / `dates.formatTime()` and never call Intl directly.
 * Formats required by the brief: `dd-mmm-yy` and `hh:mm` in Spanish.
 *
 * Month abbreviations come from a fixed table: `Intl` with locale `es`
 * returns "sept" (4 letters) or "dic." depending on the ICU version, which
 * breaks the `mmm` requirement.
 */
export interface DateFormatStrategy {
  formatDate(value: Date): string;
  formatTime(value: Date): string;
  formatLongDate(value: Date): string;
}

const MONTHS_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Default display zone; overridable per environment (NEXT_PUBLIC_TIME_ZONE). */
export const DEFAULT_TIME_ZONE = process.env.NEXT_PUBLIC_TIME_ZONE || "America/Guayaquil";

const pad = (n: number) => String(n).padStart(2, "0");

export class SpanishDateFormatStrategy implements DateFormatStrategy {
  private readonly partsFormatter: Intl.DateTimeFormat;
  private readonly longFormatter: Intl.DateTimeFormat;

  constructor(private readonly timeZone: string = DEFAULT_TIME_ZONE) {
    // Numeric parts are locale-independent; only the month name is mapped.
    this.partsFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    });
    this.longFormatter = new Intl.DateTimeFormat("es", {
      timeZone,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  /** `dd-mmm-yy`, e.g. `13-dic-26`. */
  formatDate(value: Date): string {
    if (Number.isNaN(value.getTime())) return "—";
    const { day, month, year } = this.parts(value);
    return `${pad(day)}-${MONTHS_ES[month - 1]}-${pad(year % 100)}`;
  }

  /** 24h `hh:mm`, e.g. `14:05`. */
  formatTime(value: Date): string {
    if (Number.isNaN(value.getTime())) return "—";
    const { hour, minute } = this.parts(value);
    return `${pad(hour)}:${pad(minute)}`;
  }

  formatLongDate(value: Date): string {
    if (Number.isNaN(value.getTime())) return "—";
    const text = this.longFormatter.format(value);
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  private parts(value: Date) {
    const parts = this.partsFormatter.formatToParts(value);
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value ?? 0);
    return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
  }
}

export const dates: DateFormatStrategy = new SpanishDateFormatStrategy();
