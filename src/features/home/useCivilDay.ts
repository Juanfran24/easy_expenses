import { useEffect, useReducer } from "react";
import { AppState } from "react-native";
import { dateKeyInTimeZone } from "../../utils";

const CHECK_EVERY_MS = 60_000;

// Día civil del espacio. Vuelve a pintar solo cuando ese día cambia: con la
// app abierta a medianoche o al volver a ella otro día.
export const useCivilDay = (timezone: string): string => {
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const civilDay = dateKeyInTimeZone(new Date(), timezone);

  useEffect(() => {
    const check = () => {
      if (dateKeyInTimeZone(new Date(), timezone) !== civilDay) refresh();
    };
    const timer = setInterval(check, CHECK_EVERY_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [civilDay, timezone]);

  return civilDay;
};
