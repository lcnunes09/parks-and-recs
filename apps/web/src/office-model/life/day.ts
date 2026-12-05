/**
 * The time of day in office life. The lunch rush is a plain function of the minute of the day, so tests pass a
 * number (735 is 12:15) and the page passes its clock's local time (CLAUDE.md: the computer's own time zone).
 */
const LUNCH_FROM = 12 * 60;
const LUNCH_TO = 13 * 60 + 30;
/** How much faster agents get hungry during the lunch rush. */
const RUSH = 3;

/** 3 from 12:00 to 1:30 PM, else 1. */
export function lunchRush(minute: number): number {
  return minute >= LUNCH_FROM && minute < LUNCH_TO ? RUSH : 1;
}

/** Minutes since local midnight, with seconds as a fraction. */
export function minuteOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}
