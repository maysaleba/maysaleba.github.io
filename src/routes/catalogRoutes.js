export function createCatalogRoutes({ switchGameCount, playstationGameCount }) {
  return [
    {
      path: "/steam",
      defaults: { platform: "Steam", platformLabel: "Steam", region: "" },
      helmet: {
        title: "Steam | May Sale Ba?",
        description: "Search Steam game discounts and compare sale prices in Philippine pesos.",
        canonical: "https://maysaleba.com/steam",
      },
    },
    {
      path: "/allgames",
      defaults: { platform: "", platformLabel: "All Platforms", region: "" },
      helmet: {
        title: "All Games Deals | May Sale Ba?",
        description: "Browse the latest Nintendo Switch, PlayStation, and Steam deals in the Philippines with price comparisons in PHP.",
        canonical: "https://maysaleba.com/allgames",
      },
    },
    {
      path: "/switch",
      defaults: { platform: "Switch", platformLabel: "Switch", region: "" },
      helmet: {
        title: "Nintendo Switch | May Sale Ba?",
        description: `Find ${switchGameCount}+ Nintendo Switch game deals and discounts in the Philippines, updated in PHP.`,
        canonical: "https://maysaleba.com/switch",
      },
    },
    {
      path: "/switch-2",
      defaults: { platform: "Switch 2", platformLabel: "Switch 2", region: "" },
      helmet: {
        title: "Nintendo Switch 2 | May Sale Ba?",
        description: "Compare the latest Nintendo Switch 2 deals and discounts in the Philippines with updated PHP prices.",
        canonical: "https://maysaleba.com/switch-2",
      },
    },
    {
      path: "/playstation",
      defaults: { platform: "Playstation", platformLabel: "Playstation", region: "" },
      helmet: {
        title: "PlayStation | May Sale Ba?",
        description: `Discover ${playstationGameCount}+ PlayStation deals and discounts in the Philippines, updated in PHP.`,
        canonical: "https://maysaleba.com/playstation",
      },
    },
  ];
}
