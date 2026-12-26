import hostChapters from '../public/learn/kits/review-host.json';
import guestChapters from '../public/learn/kits/review-guest.json';
import { reviewPath, type Role } from './review';
const film = (role: Role) => {
  const path = '/learn/kits/review-' + role;
  return {
    url: path + '.mp4',
    poster: path + '.jpg',
    captions: path + '.zh-CN.vtt',
    chapters: role === 'host' ? hostChapters : guestChapters,
  };
};
export const reviewFilms = { host: film('host'), guest: film('guest') };
export const reviewWatch = (role: Role, step = 1) => reviewPath + '?watch=' + role + '&step=' + step;
export const angles = { host: '设计师', guest: '客户' };
