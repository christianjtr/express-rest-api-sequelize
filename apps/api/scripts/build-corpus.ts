import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chunkArticle } from '../src/core/chunker.ts';
import type { ArticleMetadata, ArticleSection, CorpusArticle } from '../src/core/types.ts';

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php';
const USER_AGENT = 'rag-three-ways-corpus/0.1 (https://github.com/christianjtr/rag-three-ways)';
const TODAY = new Date().toISOString().slice(0, 10);
const CORPUS_DIR = new URL('../../../corpus/', import.meta.url);

interface GameEntry {
  title: string;
  genre: string;
  platform: string;
  year: number;
  developer: string;
  publisher?: string;
  series?: string;
}

const GAMES: GameEntry[] = [
  { title: 'Pong', genre: 'Sports', platform: 'Arcade', year: 1972, developer: 'Atari', publisher: 'Atari' },
  { title: 'Space Invaders', genre: 'Shooter', platform: 'Arcade', year: 1978, developer: 'Taito', publisher: 'Taito' },
  { title: 'Pac-Man', genre: 'Maze', platform: 'Arcade', year: 1980, developer: 'Namco', publisher: 'Namco', series: 'Pac-Man' },
  { title: 'Donkey Kong (1981 video game)', genre: 'Platformer', platform: 'Arcade', year: 1981, developer: 'Nintendo', publisher: 'Nintendo', series: 'Donkey Kong' },
  { title: 'Tetris', genre: 'Puzzle', platform: 'PC', year: 1984, developer: 'Alexey Pajitnov', series: 'Tetris' },
  { title: 'Super Mario Bros.', genre: 'Platformer', platform: 'NES', year: 1985, developer: 'Nintendo', publisher: 'Nintendo', series: 'Super Mario' },
  { title: 'The Legend of Zelda (video game)', genre: 'Action-adventure', platform: 'NES', year: 1986, developer: 'Nintendo', publisher: 'Nintendo', series: 'The Legend of Zelda' },
  { title: 'Sonic the Hedgehog (1991 video game)', genre: 'Platformer', platform: 'Genesis', year: 1991, developer: 'Sonic Team', publisher: 'Sega', series: 'Sonic' },
  { title: 'Street Fighter II', genre: 'Fighting', platform: 'Arcade', year: 1991, developer: 'Capcom', publisher: 'Capcom', series: 'Street Fighter' },
  { title: 'Doom (1993 video game)', genre: 'Shooter', platform: 'PC', year: 1993, developer: 'id Software', publisher: 'id Software', series: 'Doom' },
  { title: 'Myst', genre: 'Adventure', platform: 'PC', year: 1993, developer: 'Cyan', publisher: 'Brøderbund', series: 'Myst' },
  { title: 'Final Fantasy VI', genre: 'RPG', platform: 'SNES', year: 1994, developer: 'Square', publisher: 'Square', series: 'Final Fantasy' },
  { title: 'Chrono Trigger', genre: 'RPG', platform: 'SNES', year: 1995, developer: 'Square', publisher: 'Square', series: 'Chrono' },
  { title: 'Pokémon Red and Blue', genre: 'RPG', platform: 'Game Boy', year: 1996, developer: 'Game Freak', publisher: 'Nintendo', series: 'Pokémon' },
  { title: 'Super Mario 64', genre: 'Platformer', platform: 'Nintendo 64', year: 1996, developer: 'Nintendo', publisher: 'Nintendo', series: 'Super Mario' },
  { title: 'Final Fantasy VII', genre: 'RPG', platform: 'PlayStation', year: 1997, developer: 'Square', publisher: 'Square', series: 'Final Fantasy' },
  { title: 'Half-Life (video game)', genre: 'Shooter', platform: 'PC', year: 1998, developer: 'Valve', publisher: 'Sierra Studios', series: 'Half-Life' },
  { title: 'Metal Gear Solid (1998 video game)', genre: 'Stealth', platform: 'PlayStation', year: 1998, developer: 'Konami', publisher: 'Konami', series: 'Metal Gear' },
  { title: 'Silent Hill (video game)', genre: 'Survival horror', platform: 'PlayStation', year: 1999, developer: 'Konami', publisher: 'Konami', series: 'Silent Hill' },
  { title: 'Deus Ex (video game)', genre: 'RPG', platform: 'PC', year: 2000, developer: 'Ion Storm', publisher: 'Eidos Interactive', series: 'Deus Ex' },
  { title: 'Halo: Combat Evolved', genre: 'Shooter', platform: 'Xbox', year: 2001, developer: 'Bungie', publisher: 'Microsoft Game Studios', series: 'Halo' },
  { title: 'Grand Theft Auto III', genre: 'Action-adventure', platform: 'PlayStation 2', year: 2001, developer: 'Rockstar North', publisher: 'Rockstar Games', series: 'Grand Theft Auto' },
  { title: 'Metroid Prime', genre: 'Action-adventure', platform: 'GameCube', year: 2002, developer: 'Retro Studios', publisher: 'Nintendo', series: 'Metroid' },
  { title: 'Star Wars: Knights of the Old Republic', genre: 'RPG', platform: 'Xbox', year: 2003, developer: 'BioWare', publisher: 'LucasArts', series: 'Star Wars' },
  { title: 'Half-Life 2', genre: 'Shooter', platform: 'PC', year: 2004, developer: 'Valve', publisher: 'Valve', series: 'Half-Life' },
  { title: 'Resident Evil 4', genre: 'Survival horror', platform: 'GameCube', year: 2005, developer: 'Capcom', publisher: 'Capcom', series: 'Resident Evil' },
  { title: 'Shadow of the Colossus', genre: 'Action-adventure', platform: 'PlayStation 2', year: 2005, developer: 'Team Ico', publisher: 'Sony Computer Entertainment' },
  { title: 'BioShock', genre: 'Shooter', platform: 'Xbox 360', year: 2007, developer: 'Irrational Games', publisher: '2K Games', series: 'BioShock' },
  { title: 'Portal (video game)', genre: 'Puzzle', platform: 'PC', year: 2007, developer: 'Valve', publisher: 'Valve', series: 'Portal' },
  { title: 'Mass Effect (video game)', genre: 'RPG', platform: 'Xbox 360', year: 2007, developer: 'BioWare', publisher: 'Microsoft Game Studios', series: 'Mass Effect' },
  { title: 'Fallout 3', genre: 'RPG', platform: 'PC', year: 2008, developer: 'Bethesda Game Studios', publisher: 'Bethesda Softworks', series: 'Fallout' },
  { title: 'Mass Effect 2', genre: 'RPG', platform: 'Xbox 360', year: 2010, developer: 'BioWare', publisher: 'Electronic Arts', series: 'Mass Effect' },
  { title: 'Dark Souls (video game)', genre: 'Action RPG', platform: 'PlayStation 3', year: 2011, developer: 'FromSoftware', publisher: 'Bandai Namco', series: 'Souls' },
  { title: 'Minecraft', genre: 'Sandbox', platform: 'PC', year: 2011, developer: 'Mojang', publisher: 'Mojang' },
  { title: 'Journey (2012 video game)', genre: 'Adventure', platform: 'PlayStation 3', year: 2012, developer: 'Thatgamecompany', publisher: 'Sony Computer Entertainment' },
  { title: 'The Last of Us (video game)', genre: 'Action-adventure', platform: 'PlayStation 3', year: 2013, developer: 'Naughty Dog', publisher: 'Sony Computer Entertainment', series: 'The Last of Us' },
  { title: 'Bloodborne', genre: 'Action RPG', platform: 'PlayStation 4', year: 2015, developer: 'FromSoftware', publisher: 'Sony Computer Entertainment', series: 'Souls' },
  { title: 'The Witcher 3: Wild Hunt', genre: 'RPG', platform: 'PC', year: 2015, developer: 'CD Projekt Red', publisher: 'CD Projekt', series: 'The Witcher' },
  { title: 'Overwatch (2016 video game)', genre: 'Shooter', platform: 'PC', year: 2016, developer: 'Blizzard Entertainment', publisher: 'Blizzard Entertainment', series: 'Overwatch' },
  { title: 'The Legend of Zelda: Breath of the Wild', genre: 'Action-adventure', platform: 'Switch', year: 2017, developer: 'Nintendo', publisher: 'Nintendo', series: 'The Legend of Zelda' },
  { title: 'Hollow Knight', genre: 'Metroidvania', platform: 'PC', year: 2017, developer: 'Team Cherry', publisher: 'Team Cherry' },
  { title: 'Celeste (video game)', genre: 'Platformer', platform: 'PC', year: 2018, developer: 'Extremely OK Games' },
  { title: 'Disco Elysium', genre: 'RPG', platform: 'PC', year: 2019, developer: 'ZA/UM', publisher: 'ZA/UM' },
  { title: 'Hades (video game)', genre: 'Roguelike', platform: 'PC', year: 2020, developer: 'Supergiant Games', publisher: 'Supergiant Games' },
  { title: 'Animal Crossing: New Horizons', genre: 'Life simulation', platform: 'Switch', year: 2020, developer: 'Nintendo', publisher: 'Nintendo', series: 'Animal Crossing' },
  { title: 'Elden Ring', genre: 'Action RPG', platform: 'PC', year: 2022, developer: 'FromSoftware', publisher: 'Bandai Namco', series: 'Souls' },
  { title: 'Stardew Valley', genre: 'Simulation', platform: 'PC', year: 2016, developer: 'ConcernedApe', publisher: 'ConcernedApe' },
  { title: "Baldur's Gate 3", genre: 'RPG', platform: 'PC', year: 2023, developer: 'Larian Studios', publisher: 'Larian Studios', series: "Baldur's Gate" },
];

const SECTION_ORDER = ['Gameplay', 'Plot', 'Development', 'Release', 'Reception', 'Legacy'];

interface ExtractPage {
  title?: string;
  missing?: string;
  extract?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return (await response.json()) as T;
}

function idForTitle(title: string): string {
  return title
    .replace(/\s*\([^)]*\)/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function canonicalSection(heading: string): string | undefined {
  const key = heading.toLowerCase();
  if (key.includes('gameplay')) return 'Gameplay';
  if (key.includes('plot') || key.includes('synopsis') || key.includes('story')) return 'Plot';
  if (key.includes('development') || key.includes('production')) return 'Development';
  if (key.includes('release') || key.includes('marketing') || key.includes('promotion')) return 'Release';
  if (key.includes('reception') || key.includes('reviews')) return 'Reception';
  if (key.includes('legacy') || key.includes('impact') || key.includes('sequel')) return 'Legacy';
  return undefined;
}

function cleanParagraph(text: string): string {
  return text
    .replace(/\[\s*(?:citation needed|note \d+|nb \d+|\d+|[a-z])\s*\]/gi, '')
    .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
    .replace(/\[\[|\]\]/g, '')
    .replace(/''/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const HEADING = /^(={2,6})\s*(.+?)\s*\1$/;
const SKIP_PARAGRAPH = /^(main article|see also|further information):/i;

function parseSections(extract: string): ArticleSection[] {
  const lead: string[] = [];
  const collected = new Map<string, string[]>();
  const stack: { level: number; target: string | undefined }[] = [];
  let paragraph: string[] = [];
  let target: string[] | null = lead;

  const flush = (): void => {
    if (paragraph.length === 0) return;
    const text = cleanParagraph(paragraph.join(' '));
    paragraph = [];
    if (!text || SKIP_PARAGRAPH.test(text)) return;
    target?.push(text);
  };

  const sectionFor = (key: string): string[] => {
    const existing = collected.get(key);
    if (existing) return existing;
    const created: string[] = [];
    collected.set(key, created);
    return created;
  };

  for (const raw of extract.split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading?.[1] && heading[2]) {
      flush();
      const level = heading[1].length;
      while (stack.length > 0 && (stack[stack.length - 1]?.level ?? 0) >= level) stack.pop();
      const found = [...stack].reverse().find((entry) => entry.target);
      const ancestor = found?.target ?? canonicalSection(heading[2]);
      stack.push({ level, target: ancestor });
      target = ancestor ? sectionFor(ancestor) : null;
      continue;
    }
    paragraph.push(line);
  }
  flush();

  const sections: ArticleSection[] = [];
  if (lead.length > 0) {
    sections.push({ heading: 'Overview', text: lead.join('\n\n') });
  }
  for (const heading of SECTION_ORDER) {
    const paragraphs = collected.get(heading);
    if (paragraphs && paragraphs.length > 0) {
      sections.push({ heading, text: paragraphs.join('\n\n') });
    }
  }
  return sections;
}

function metadataFor(game: GameEntry): ArticleMetadata {
  const metadata: ArticleMetadata = {
    genre: game.genre,
    platform: game.platform,
    year: game.year,
    developer: game.developer,
  };
  if (game.publisher) metadata.publisher = game.publisher;
  if (game.series) metadata.series = game.series;
  return metadata;
}

async function main(): Promise<void> {
  const articles: CorpusArticle[] = [];

  for (const [index, game] of GAMES.entries()) {
    const url = `${WIKIPEDIA}?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&titles=${encodeURIComponent(game.title)}`;
    const data = await getJson<{ query: { pages: Record<string, ExtractPage> } }>(url);
    const page = Object.values(data.query.pages)[0];
    if (!page?.extract || page.missing !== undefined) {
      throw new Error(`Article not found or empty: ${game.title}`);
    }

    const title = page.title ?? game.title;
    if (/disambiguation/i.test(title)) throw new Error(`Resolved to a disambiguation page: ${game.title}`);

    const sections = parseSections(page.extract);
    if (sections.length === 0) throw new Error(`No sections extracted for ${title}`);

    articles.push({
      id: idForTitle(title),
      title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
      metadata: metadataFor(game),
      sections,
      retrievedAt: TODAY,
    });

    console.log(`[${index + 1}/${GAMES.length}] ${title} (${sections.length} sections)`);
    await sleep(50);
  }

  articles.sort((left, right) => left.id.localeCompare(right.id));

  const lines = articles.map((article) => JSON.stringify(article));
  await writeFile(fileURLToPath(new URL('games.jsonl', CORPUS_DIR)), `${lines.join('\n')}\n`);

  const sources = [
    '# Sources',
    '',
    `Snapshot of ${articles.length} English Wikipedia articles about video games, retrieved on ${TODAY}.`,
    '',
    'Article text is licensed CC BY-SA 4.0; the license text is in `LICENSE`.',
    'Metadata (genre, platform, year, developer, publisher, series) is curated from the same',
    'articles and Wikidata. Facts are not copyrightable, so it carries no separate license.',
    '',
    '| Game | Wikipedia | Retrieved |',
    '| --- | --- | --- |',
    ...articles.map(
      (article) => `| ${article.title} | [${article.title}](${article.url}) | ${article.retrievedAt} |`,
    ),
    '',
    'Section headings are normalized to Gameplay, Plot, Development, Release, Reception, and',
    'Legacy. Subheadings are folded into their parent section, and the article lead becomes',
    'Overview. Regenerate with `pnpm corpus`.',
    '',
  ];
  await writeFile(fileURLToPath(new URL('SOURCES.md', CORPUS_DIR)), sources.join('\n'));

  const chunks = articles.flatMap((article) => chunkArticle(article));
  const chars = articles.reduce(
    (sum, article) =>
      sum + article.sections.reduce((total, section) => total + section.text.length, 0),
    0,
  );
  console.log('');
  console.log(`articles: ${articles.length}`);
  console.log(`chunks:   ${chunks.length}`);
  console.log(`chars:    ${chars}`);
}

await main();
