
import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { holidayApi } from "../api/modules/holiday.api";

// Official Punjab Government 2027 gazetted public holidays only.
const VERIFIED_PUNJAB_2027 = [
  ["Christmas Day", "2026-12-25"],
  ["Republic Day", "2027-01-26"],
  ["Birthday of Sri Guru Ravidas Ji", "2027-02-20"],
  ["Maha Shivaratri", "2027-03-06"],
  ["Holi", "2027-03-23"],
  ["Good Friday", "2027-03-26"],
  ["Birthday of Dr. B.R. Ambedkar", "2027-04-14"],
  ["Id-ul-Zuha (Bakrid)", "2027-05-17"],
  ["Muharram", "2027-06-16"],
  ["Independence Day", "2027-08-15"],
  ["Janam Ashtami", "2027-08-25"],
  ["Birthday of Mahatma Gandhi Ji", "2027-10-02"],
  ["Dussehra", "2027-10-09"],
  ["Diwali-Break", "2027-10-28"],
  ["Diwali", "2027-10-29"],
  ["Diwali-Break", "2027-10-30"],
  ["Diwali-Break", "2027-10-31"],
  ["Diwali-Break", "2027-11-01"],
  ["Diwali-Break", "2027-11-02"],
  ["Diwali-Break", "2027-11-03"],
  ["Diwali-Break", "2027-11-04"],
  ["Diwali-Break", "2027-11-05"],
  ["Diwali-Break", "2027-11-06"],
  ["Diwali-Break", "2027-11-07"],
  ["Birthday of Sri Guru Nanak Dev Ji", "2027-11-14"],
  ["Christmas Day", "2027-12-25"],
].map(([name, date], index) => ({
  id: `pb-2027-${index}`,
  name,
  date,
  type: "Gazetted public holiday",
  states: ["Punjab"],
}));

function mapApiHoliday(h) {
  return {
    id: h.id,
    name: h.name,
    date: h.holiday_date || h.date,
    type: h.is_optional
      ? "Optional holiday"
      : h.description || "Company holiday",
    is_optional: Boolean(h.is_optional),
    description: h.description || "",
    fromApi: true,
  };
}

function mergeHolidays(apiHolidays) {
  const byKey = new Map();

  for (const item of VERIFIED_PUNJAB_2027) {
    byKey.set(`${item.date}::${item.name.toLowerCase()}`, item);
  }

  for (const item of apiHolidays) {
    for (const [key, existing] of byKey.entries()) {
      if (!existing.fromApi && existing.date === item.date) {
        byKey.delete(key);
      }
    }

    byKey.set(`api-${item.id ?? `${item.date}-${item.name}`}`, item);
  }

  return Array.from(byKey.values());
}

// Shared query configuration for Calendar and login-time preloading.
export function holidaysQueryOptions() {
  return {
    queryKey: ["holidays"],
    queryFn: async () => {
      try {
        const rows = await holidayApi.getHolidays();

        const apiHolidays = Array.isArray(rows)
          ? rows.map(mapApiHoliday)
          : Array.isArray(rows?.items)
            ? rows.items.map(mapApiHoliday)
            : [];

        return mergeHolidays(apiHolidays);
      } catch (error) {
        // Keep the existing fallback if the API is unavailable.
        return VERIFIED_PUNJAB_2027;
      }
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  };
}

function getToday() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export default function useHolidays() {
  const queryClient = useQueryClient();

  const query = useQuery(holidaysQueryOptions());

  const setHolidays = useCallback(
    (updater) => {
      queryClient.setQueryData(["holidays"], (current) => {
        const existing = current ?? VERIFIED_PUNJAB_2027;

        return typeof updater === "function"
          ? updater(existing)
          : updater;
      });
    },
    [queryClient]
  );

  const today = getToday();

  const holidays = useMemo(() => {
    return (query.data ?? VERIFIED_PUNJAB_2027)
      .filter((holiday) => holiday.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [query.data, today]);

  return {
    holidays,
    setHolidays,
    loadingHolidays: query.isLoading,
    holidayError: holidays.length ? "" : "No upcoming holidays found.",
  };
}
