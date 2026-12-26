import type { StrapiApp } from '@strapi/strapi/admin';
import type { ContentManagerPlugin } from '@strapi/content-manager/strapi-admin';
import { Book } from '@strapi/icons';
import { coursePanel } from './extensions/CoursePanel';
import { articleRead } from './extensions/editorial';
import { editorialPanel } from './extensions/EditorialPanel';
import { sectionColumn } from './extensions/sectionColumn';
import logo from './extensions/tupu.png';
import { theme } from './extensions/theme';
import { zhHans } from './extensions/zh-Hans';
import './extensions/brand.css';

export default {
  register(app: StrapiApp) {
    const title = { id: 'tupu.desk.title', defaultMessage: '内容工作台' };
    app.addMenuLink({
      to: 'editorial',
      icon: Book,
      intlLabel: title,
      permissions: [articleRead],
      position: 2,
      Component: () => import('./extensions/Desk'),
    });
    app.widgets.register(current => [
      {
        id: 'tupu-editorial',
        icon: Book,
        title,
        permissions: [articleRead],
        link: { href: '/editorial', label: { id: 'tupu.desk.open', defaultMessage: '打开工作台' } },
        component: () => import('./extensions/Desk').then(view => view.DeskWidget),
      },
      ...current,
    ]);

    app.customFields.register({
      name:'reader-content', type:'json',
      intlLabel: { id:'tupu.structured.name', defaultMessage:'学习内容与展示设置' },
      intlDescription: { id:'tupu.structured.hint', defaultMessage:'编辑操作步骤、题目和关联信息。' },
      components:{ Input:()=>import('./extensions/ReaderDataInput') },
    });
    app.customFields.register({
      name: 'teaching-chapters',
      type: 'json',
      intlLabel: { id: 'tupu.chapters.name', defaultMessage: '视频章节' },
      intlDescription: { id: 'tupu.chapters.hint', defaultMessage: '为每一章选择开始时间、标题和跟练步骤。' },
      components: { Input: () => import('./extensions/ChaptersInput') },
    });
  },

  config: {
    auth: { logo },
    menu: { logo },
    locales: ['zh-Hans'],
    translations: { 'zh-Hans': zhHans },
    theme,
    tutorials: false,
    notifications: { releases: false },
  },

  bootstrap(app: StrapiApp) {
    const manager = app.getPlugin('content-manager').apis as Pick<
      ContentManagerPlugin,
      'addEditViewSidePanel'
    >;
    manager.addEditViewSidePanel(panels => {
      const index = panels.findIndex(panel => panel.type === 'actions') + 1;
      return [...panels.slice(0, index), editorialPanel, ...panels.slice(index), coursePanel];
    });
    // Strapi 在 bootstrap 之后、首次渲染之前读取该键。保留管理员的语言选择。
    if (localStorage.getItem('STRAPI_GUIDED_TOUR') === null) {
      localStorage.setItem('STRAPI_GUIDED_TOUR', JSON.stringify({ enabled: false }));
    }
    const key = 'strapi-admin-language';
    if (!localStorage.getItem(key)) localStorage.setItem(key, 'zh-Hans');
    document.documentElement.lang = localStorage.getItem(key) || 'zh-Hans';
    document.title = '灵感图谱内容管理';
    document.documentElement.dataset.skin = 'liquid';
    if (document.documentElement.lang === 'zh-Hans') {
      app.registerHook('Admin/CM/pages/ListView/inject-column-in-table', sectionColumn);
    }
  },
};
