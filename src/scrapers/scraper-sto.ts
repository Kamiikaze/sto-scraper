import { HistoryScraperConfig, runScraper } from "./scraper-history";

export const STO_CONFIG: HistoryScraperConfig = {
  website: "s.to",
  loginUrl: "https://serienstream.to/login",
  searchUrl: "https://serienstream.to/account/watch-history",
  movieSeason: "0",
  selectors: {
    card: ".seen-card",
    title: "h2 a",
    info: "p a[title]",
    time: "span.float-end",
    next: ".pagination a[rel='next']",
  },
};

if (require.main === module) {
  runScraper(STO_CONFIG);
}
