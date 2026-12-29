import { useDocumentRBAC, useForm } from '@strapi/strapi/admin';
import type { EditViewContext, PanelComponent } from '@strapi/content-manager/strapi-admin';
import { ArrowUpRight, CircleCheck, CircleAlert, Lightbulb } from 'lucide-react';
import { fields, text, slugSafe, sectionKey, notesFor, type Values, type Name } from './editorial';
const routes = new Map([
  ['updates', '/changelog'],
  ['blog', '/blog'],
  ['academy', '/academy'],
  ['paths', '/paths'],
  ['help', '/help'],
  ['faq', '/faq'],
  ['cases', '/cases'],
  ['prompts', '/prompts'],
]);

function EditorialChecks({ document, documentId, activeTab }: EditViewContext) {
  const rbac = useDocumentRBAC('EditorialChecks', state => state);
  const form = useForm('EditorialChecks', state => state.values as Values);
  if (rbac.isLoading || !(documentId ? rbac.canRead : rbac.canCreate)) return null;
  const permissions = documentId ? rbac.canReadFields : rbac.canCreateFields;
  const visible: Values = {};
  for (const key of Object.keys(fields) as Name[]) {
    if (rbac.canUserAction(key, permissions, fields[key])) visible[key] = form[key];
  }
  const notes = notesFor(visible, 'category' in visible ? document?.category : undefined);
  // 始终从已保存的版本取链接。若草稿已修改，必须切换到已发布标签才能确定公开网址。
  const published = document?.status === 'published' || (activeTab === 'published' && document?.publishedAt);
  const path = published && 'section' in visible
    ? routes.get(sectionKey(document?.section, 'readerData' in visible ? document?.readerData : undefined))
    : undefined;
  const slug = published && 'slug' in visible ? text(document?.slug) : '';
  const href = path && slugSafe(slug) ? path + '/' + encodeURIComponent(slug) : '';
  const icons = { ok: CircleCheck, check: CircleAlert, tip: Lightbulb };
  return (
    <div className="tupu-checks">
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer">
          查看用户页面 <ArrowUpRight size={15} />
        </a>
      )}
      {notes.map(({ state, text }) => {
        const Icon = icons[state];
        return (
          <p key={text} data-state={state}>
            <Icon size={15} aria-hidden="true" />
            {text}
          </p>
        );
      })}
      <small>仅核对可见字段。建议项可留空。</small>
    </div>
  );
}

export const editorialPanel: PanelComponent = props =>
  props.model === 'api::article.article'
    ? { title: '发布前检查', content: <EditorialChecks {...props} /> }
    : null;
