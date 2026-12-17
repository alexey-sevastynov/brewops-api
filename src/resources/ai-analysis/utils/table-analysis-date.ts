const kyivDateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

export function getKyivDateKey(date = new Date()) {
    return kyivDateFormatter.format(date);
}
