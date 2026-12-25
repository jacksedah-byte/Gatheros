/** The festive logo (with a holiday hat), shown until the end of 1 January 2027, Nairobi time. Then the usual logo returns by itself. */
export const HOLIDAY_LOGO_UNTIL = Date.parse("2027-01-02T00:00:00+03:00");
export const HOLIDAY_LOGO = "/logo-holiday.png";

export function holidayLogoOn(now: number = Date.now()) {
  return now < HOLIDAY_LOGO_UNTIL;
}
