import { useEffect, useState } from "react";

// Fetches Indian holidays (nationwide + Punjab / Haryana / Chandigarh) from the
// public indian-festival-api and merges in the verified Punjab 2027 gazette list.
// Moved unchanged from Dashboard.jsx; the request URLs, filtering and the
// fallback data are identical.
export default function useHolidays() {
  // Stores holidays fetched from the India holiday API
  const [holidays, setHolidays] = useState([]);

  // Tracks the holiday API loading and error states
  const [loadingHolidays, setLoadingHolidays] = useState(true);
  const [holidayError, setHolidayError] = useState("");

  // Fetch Indian holidays for this year and next year when the dashboard loads
  useEffect(() => {
    let isMounted = true;

    async function fetchHolidays() {
      try {
        setLoadingHolidays(true);
        setHolidayError("");

        const states = ["Punjab", "Haryana", "Chandigarh"];

        // Fetch nationwide and regional festivals.
        const requests = [
          fetch("https://indian-festival-api.vercel.app/api/festivals"),
          ...states.map((state) =>
            fetch(
              `https://indian-festival-api.vercel.app/api/festivals?state=${encodeURIComponent(state)}`
            )
          ),
        ];

        const responses = await Promise.all(requests);

        const failedResponse = responses.find(
          (response) => !response.ok
        );

        if (failedResponse) {
          throw new Error(`API error: ${failedResponse.status}`);
        }

        const results = await Promise.all(
          responses.map((response) => response.json())
        );

        // Combine all results.
        const allRecords = results.flatMap((result) =>
          Array.isArray(result.data) ? result.data : []
        );

        const currentYear = new Date().getFullYear();
        const targetYears = [currentYear, currentYear + 1];

        // Keep only holidays that apply nationwide or to the selected regions.
        // Create separate records for this year and next year so the calendar
        // can display both years when the API provides their dates.
        const uniqueHolidays = new Map();

        // Official Punjab Government 2027 gazetted public holidays only.
        // Source: Punjab Government Gazette, Notification No. 06/03/2026-2PP3/551,
        // dated 15 October 2026.
        const verifiedPunjab2027 = [
          ["Birthday of Sri Guru Gobind Singh Ji", "2027-01-15"],
          ["Republic Day", "2027-01-26"],
          ["Birthday of Sri Guru Ravidas Ji", "2027-02-20"],
          ["Maha Shivaratri", "2027-03-06"],
          ["Idul Fitr", "2027-03-10"],
          ["Holi", "2027-03-23"],
          ["Shaheedi Diwas of Bhagat Singh, Sukhdev and Rajguru Ji", "2027-03-23"],
          ["Good Friday", "2027-03-26"],
          ["Birthday of Sri Guru Nabha Dass Ji", "2027-04-08"],
          ["Vaisakhi", "2027-04-14"],
          ["Birthday of Dr. B.R. Ambedkar", "2027-04-14"],
          ["Ram Navami", "2027-04-15"],
          ["Mahavir Jayanti", "2027-04-19"],
          ["May Day", "2027-05-01"],
          ["Birthday of Lord Parshuram Ji", "2027-05-08"],
          ["Id-ul-Zuha (Bakrid)", "2027-05-17"],
          ["Martyrdom Day of Sri Guru Arjun Dev Ji", "2027-06-08"],
          ["Kabir Jayanti", "2027-06-18"],
          ["Martyrdom Day of Shaheed Udham Singh Ji", "2027-07-31"],
          ["Independence Day", "2027-08-15"],
          ["Janam Ashtami", "2027-08-25"],
          ["Maharaja Agarsain Jayanti", "2027-09-30"],
          ["Birthday of Mahatma Gandhi Ji", "2027-10-02"],
          ["Dussehra", "2027-10-09"],
          ["Birthday of Maharishi Valmiki Ji", "2027-10-15"],
          ["Diwali", "2027-10-29"],
          ["Vishwakarma Day", "2027-10-30"],
          ["Birthday of Sri Guru Nanak Dev Ji", "2027-11-14"],
          ["Martyrdom Day of S. Kartar Singh Sarabha Ji", "2027-11-16"],
          ["Martyrdom Day of Sri Guru Teg Bahadur Ji", "2027-12-03"],
          ["Christmas Day", "2027-12-25"],
          ["Shaheedi Sabha, Shri Fatehgarh Sahib", "2027-12-28"],
        ].map(([name, date]) => ({ name, date, type: "Gazetted public holiday" }));

        verifiedPunjab2027.forEach((holiday) => {
          uniqueHolidays.set(`${holiday.date}-${holiday.name}`, {
            ...holiday,
            states: ["Punjab"],
          });
        });

        allRecords.forEach((holiday) => {
          if (!holiday.name) return;

          const statesForHoliday = (holiday.states || []).map((state) =>
            String(state).toLowerCase()
          );

          const isApplicable =
            statesForHoliday.includes("all") ||
            statesForHoliday.includes("all india") ||
            statesForHoliday.some((state) =>
              states.some((selected) =>
                state.includes(selected.toLowerCase())
              )
            );

          if (!isApplicable) return;

          targetYears.forEach((year) => {
            // Prefer the API's date for the requested year.
            let date = holiday[`date_${year}`];

            // This API currently documents date_2026. For fixed-date
            // holidays only, safely carry the same month/day into next year.
            // Do not guess dates for lunar or moveable festivals.
            if (!date && holiday.fixed_date && holiday.month && holiday.day) {
              date = `${year}-${String(holiday.month).padStart(2, "0")}-${String(holiday.day).padStart(2, "0")}`;
            }

            if (!date) return;

            uniqueHolidays.set(`${date}-${holiday.name}`, {
              id: holiday.id,
              name: holiday.name,
              date,
              type: holiday.national_holiday
                ? "National holiday"
                : "Regional / Festival",
              states: holiday.states || [],
            });
          });
        });

        const today = [
          new Date().getFullYear(),
          String(new Date().getMonth() + 1).padStart(2, "0"),
          String(new Date().getDate()).padStart(2, "0"),
        ].join("-");

        const upcoming = [...uniqueHolidays.values()]
          .filter((holiday) => holiday.date >= today)
          .sort((a, b) => a.date.localeCompare(b.date));

        if (!upcoming.length) {
          throw new Error("No upcoming holidays found.");
        }

        if (isMounted) {
          setHolidays(upcoming);
        }
      } catch (error) {
        console.error("Holiday API error:", error);

        if (isMounted) {
          setHolidayError(error.message);
        }
      } finally {
        if (isMounted) {
          setLoadingHolidays(false);
        }
      }
    }

    fetchHolidays();

    return () => {
      isMounted = false;
    };
  }, []);

  return { holidays, loadingHolidays, holidayError };
}
