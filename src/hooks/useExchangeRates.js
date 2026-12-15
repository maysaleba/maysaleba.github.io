import { useEffect, useState } from "react";
import axios from "axios";

const EXCHANGE_RATE_URL =
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json";

export default function useExchangeRates() {
  const [rates, setRates] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    axios
      .get(EXCHANGE_RATE_URL)
      .then((response) => {
        if (!active) return;
        const usdRates = response.data?.usd || {};
        const normalizedRates = Object.fromEntries(
          Object.entries(usdRates).map(([currency, rate]) => [
            currency.toUpperCase(),
            rate,
          ])
        );
        setRates(normalizedRates);
        setError(null);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError);
        console.error("Error fetching currency data:", requestError);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return {
    rates,
    makeswitch: rates.PHP ? "1" : null,
    isLoading,
    error,
  };
}
