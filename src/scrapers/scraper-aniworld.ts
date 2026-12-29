import { HistoryScraperConfig, runScraper } from "./scraper-history";

export const ANIWORLD_CONFIG: HistoryScraperConfig = {
  website: "aniworld.to",
  loginUrl: "https://aniworld.to/login",
  searchUrl: "https://aniworld.to/account/watch-history",
  movieSeason: "Movie",
  selectors: {
    card: ".seen-card",
    title: "h2 a",
    info: "p[title]",
    time: "span.float-end",
    next: ".pagination a[rel='next']",
  },
};

if (require.main === module) {
  runScraper(ANIWORLD_CONFIG);
}
