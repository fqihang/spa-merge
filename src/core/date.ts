export function startOfLocalWeek(date = new Date()): Date {
  const result = startOfLocalDay(date);
  const day = result.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  result.setDate(result.getDate() + mondayOffset);
  return result;
}

export function startOfLocalDay(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function fromDateInputValue(value?: string): Date {
  if (!value) {
    return startOfLocalWeek();
  }

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) {
    return startOfLocalWeek();
  }

  return new Date(year, month - 1, day);
}

export function toIsoBoundary(date: Date): string {
  return date.toISOString();
}
