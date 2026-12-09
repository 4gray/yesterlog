/**
 * The UI is English-only, so every date, weekday, month and number label is
 * formatted with one fixed locale instead of the OS locale. Without this a
 * German macOS rendered "MITTWOCH, 17. JUNI" and "29,9h" next to English copy.
 * en-US matches the month-first labels used across the app ("JUN 15–21").
 * Clock times opt into 24-hour format explicitly with hourCycle "h23".
 */
export const APP_LOCALE = "en-US";
