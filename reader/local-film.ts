type Chapter = { title: string; seconds: number; step: number };
type ArticleTitles = { chapters?: { title: string; seconds: number }[] };

// Only replace the preset chapter names when the timings still match its subtitles and exercises.
export function classroomFilm(name: string, chapters: Chapter[]) {
  const file = '/learn/kits/' + name;
  const defaults = { url: file + '.mp4', poster: file + '.jpg', captions: file + '.zh-CN.vtt', chapters };
  const recording = (article?: ArticleTitles) => {
    const titles = article?.chapters;
    if (
      !titles ||
      titles.length !== chapters.length ||
      !titles.every(
        (c, i) => c.title?.trim() && Math.round(1000 * c.seconds) === Math.round(1000 * chapters[i].seconds),
      )
    )
      return defaults;
    return { ...defaults, chapters: chapters.map((ch, i) => ({ ...ch, title: titles[i].title.trim() })) };
  };
  return { defaults, recording };
}
