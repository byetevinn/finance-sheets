export function text(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new Error("Expected text");
  return value;
}

export function number(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error("Expected numeric value");
  return value;
}

export function cents(value: unknown): number | null {
  const amount = number(value);
  if (amount === null) return null;
  const scaled = amount * 100;
  const rounded = Math.round(scaled);
  if (!Number.isSafeInteger(rounded) || Math.abs(scaled - rounded) > 0.000001)
    throw new Error("Invalid cent precision");
  return rounded;
}

export function date(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0)
      throw new Error("Invalid date serial");
    const time = Date.UTC(1899, 11, 30) + value * 86400000;
    if (!Number.isFinite(time) || !Number.isFinite(new Date(time).getTime()))
      throw new Error("Invalid date serial");
    return new Date(time).toISOString().slice(0, 10);
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new Error("Invalid ISO date");
  const parsed = new Date(`${value}T00:00:00Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  )
    throw new Error("Invalid ISO date");
  return value;
}

export function timestamp(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number") {
    const time = Date.UTC(1899, 11, 30) + Math.round(value * 86400000);
    if (
      value < 0 ||
      !Number.isFinite(time) ||
      !Number.isFinite(new Date(time).getTime())
    )
      throw new Error("Invalid timestamp");
    return new Date(time).toISOString().replace("Z", "");
  }
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(value)
  )
    throw new Error("Invalid timestamp");
  date(value.slice(0, 10));
  const [hour, minute, second = "0"] = value.slice(11).split(":");
  if (+hour > 23 || +minute > 59 || +second >= 60)
    throw new Error("Invalid timestamp");
  return value;
}

export function month(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number") return date(value)?.slice(0, 7) ?? null;
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value))
    throw new Error("Invalid reference month");
  return value;
}
