import { Page } from "puppeteer";
import { ScraperConfig, SeriesData } from "../types";
import { ScraperUtils } from "./scraper-utils";

export interface HistoryScraperConfig extends ScraperConfig {
  // Key under which movies and specials (season 0) are saved
  movieSeason: string;
}

// s.to and aniworld.to share the same watch history layout.
export class HistoryScraper {
  private utils: ScraperUtils;
  private config: HistoryScraperConfig;
  private movieTitles: { [title: string]: SeriesData } = {};
  private limit: number;

  constructor(config: HistoryScraperConfig, limit: number = 0) {
    this.config = config;
    this.utils = new ScraperUtils(config);
    this.limit = limit;
  }

  formatSeenDate(dateString: string) {
    // "2026-12-15 02:55" (local time)
    return new Date(dateString.replace(" ", "T"));
  }

  async scrape(): Promise<void> {
    const browser = await this.utils.launchBrowser();

    try {
      await this.utils.performLogin(browser);
      const page = await this.utils.setupPage(browser);
      await page.goto(this.config.searchUrl);

      await this.scrapePages(page);

      const totalMovies = Object.keys(this.movieTitles).length;
      console.log(`\nFound ${totalMovies} unique series on ${this.config.website}`);

      await this.utils.saveToFile(this.movieTitles, this.config.website);
    } finally {
      await browser.close();
    }
  }

  private async scrapePages(page: Page): Promise<void> {
    let currentPage = 1;

    while (true) {
      const nextUrl = await this.scrapePage(page, currentPage);

      if (!nextUrl || (this.limit > 0 && currentPage >= this.limit)) {
        break;
      }

      currentPage++;
      await page.goto(nextUrl);
    }
  }

  // Returns the URL of the next page, or null on the last page.
  // Throws if the page can't be read, so incomplete data never replaces the saved history.
  private async scrapePage(
    page: Page,
    pageNum: number,
  ): Promise<string | null> {
    const { rows, nextUrl } = await page.evaluate(
      (s) => ({
        rows: Array.from(document.querySelectorAll(s.card)).map((c) => ({
          title: c.querySelector(s.title)?.textContent?.trim() ?? "",
          info: c.querySelector(s.info)?.getAttribute("title")?.trim() ?? "",
          date: c.querySelector(s.time)?.textContent?.trim() ?? "",
        })),
        nextUrl:
          document.querySelector<HTMLAnchorElement>(s.next)?.href ?? null,
      }),
      this.config.selectors,
    );

    if (rows.length === 0) {
      throw new Error(
        `No entries found on page ${pageNum} (${page.url()}). Nothing was saved. The page layout may have changed.`,
      );
    }

    for (const row of rows) {
      this.processRow(row);
    }

    process.stdout.write(`\rProgress: ${pageNum} / ?`);

    return nextUrl;
  }

  private processRow(data: { title: string; info: string; date: string }): void {
    // "S1 E12 – Episode title", the title can be missing
    const info = data.info.replace(/\s+/g, " ");
    const match = info.match(/^S(\d+) E(\d+)(?: – ?(.*))?$/);
    if (!data.title || !match) {
      console.error("\nSkipped unreadable entry:", data);
      return;
    }

    const [, season, episode, episodeTitle = ""] = match;
    const seasonNumber = Number(season) > 0 ? season : this.config.movieSeason;

    const series = (this.movieTitles[data.title] ??= {
      seasonCount: 0,
      totalEpisodesCount: 0,
      seasons: {},
    });

    if (!series.seasons[seasonNumber]) {
      series.seasons[seasonNumber] = { episodeCount: 0, episodes: {} };
      series.seasonCount++;
    }

    series.totalEpisodesCount++;
    series.seasons[seasonNumber].episodeCount++;
    series.seasons[seasonNumber].episodes[episode] = {
      title: episodeTitle,
      seenAt: this.formatSeenDate(data.date),
    };
  }
}

// CLI execution
export function runScraper(config: HistoryScraperConfig): void {
  const limit = parseInt(process.argv[2]) || 0;
  new HistoryScraper(config, limit).scrape().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
