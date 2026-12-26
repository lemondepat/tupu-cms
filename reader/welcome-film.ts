import chapters from '../public/learn/kits/welcome-studio.json';
import { classroomFilm } from './local-film';
export const { defaults: welcomeFilm, recording: welcomeRecording } = classroomFilm(
  'welcome-studio',
  chapters,
);
