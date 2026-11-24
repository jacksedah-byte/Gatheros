function escape(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function stamp(value: number) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildCalendar(
  name: string,
  email: string,
  items: Array<{
    uid: string;
    title: string;
    description: string;
    start: number;
    end: number;
    allDay: boolean;
  }>,
) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//The Gathering & Co.//GatherOS//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escape(name)}`,
    `X-WR-CALDESC:${escape("Your private GatherOS calendar")}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const item of items) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.uid}`,
      `DTSTAMP:${stamp(Date.now())}`,
      `DTSTART:${stamp(item.start)}`,
      `DTEND:${stamp(item.end || item.start + 3600_000)}`,
      `SUMMARY:${escape(item.title)}`,
      `DESCRIPTION:${escape(item.description)}`,
      `ATTENDEE:mailto:${email}`,
      "STATUS:CONFIRMED",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
