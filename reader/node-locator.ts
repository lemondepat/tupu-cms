import { photos } from './asset-course';

export type SearchCard = {
  id: string;
  name: string;
  image?: string;
  prompt?: string;
  content?: string;
};
export const cards: SearchCard[] = [
  { id: 'day', name: '橱窗主图', image: photos.day.src, prompt: photos.day.prompt },
  { id: 'evening', name: '橱窗主图', image: photos.evening.src, prompt: photos.evening.prompt },
  { id: 'invite', name: '周末邀约', content: '落日场，周末见' },
  { id: 'spare', name: '白窗参考', image: '/learn/media/lesson01-t2i-basic.jpg', prompt: '猫坐在白色窗台。' },
  { id: 'copy', name: '标题备选', prompt: '写一句木窗邀约', content: '傍晚六点半，一起来喝茶' },
  { id: 'type', name: '品牌字体', content: 'Moku Cafe' },
];
export const filters = ['全部', '收藏', '图片', '文本'] as const;
export type FindFilter = (typeof filters)[number];
export function excerpt(c: SearchCard) {
  return c.prompt?.trim() || c.content?.trim() || '';
}
// A canvas search matches one continuous fragment. A text node with a
// prompt shows that prompt in the results instead of the finished copy.
export function findCards(query: string, filter: FindFilter, stars: ReadonlySet<string>) {
  const q = query.trim().toLowerCase();
  return cards.filter((c) => {
    if (filter === '收藏' && !stars.has(c.id)) return false;
    if (filter === '图片' && !c.image) return false;
    if (filter === '文本' && c.image) return false;
    return (c.name + ' ' + excerpt(c)).toLowerCase().includes(q);
  });
}
export function emptyHint(query: string, filter: FindFilter, stars: ReadonlySet<string>) {
  if (filter === '收藏') {
    if (!stars.size) return '练习画布里还没有收藏。切到「全部」，点结果旁的星标再来。';
    return '你有 ' + stars.size + ' 个收藏，但没有匹配这段话的。清空搜索，或切回「全部」。';
  }
  if (filter !== '全部' && findCards(query, '全部', stars).length)
    return '这段话在另一类节点里。试试「全部」。';
  if (/\s/u.test(query.trim())) return '这里按连续文字查找。把分开的词换成一小段原话，试试「暖光」。';
  if (cards.some((c) => c.prompt && c.content?.includes(query.trim())))
    return '这段正文有对应的提示词。搜「标题备选」或「写一句」，打开节点再读正文。';
  return '没有匹配的节点。试试节点名或当前提示词中相连的几个字。';
}
