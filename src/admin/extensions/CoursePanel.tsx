import { useDocumentRBAC, useField, useForm } from '@strapi/strapi/admin';
import type { PanelComponent } from '@strapi/content-manager/strapi-admin';
import { useLocation } from 'react-router-dom';
import catalog from './lessons.json';
import { ideaFor } from './lessonIdeas';
import { compareRecording, courseResources, fields, type Values } from './editorial';

const lessons = catalog.flatMap(group => group.lessons);
const localPractice = new Map([
  ['/app/practice/tupu-whats-new/whatsnew-toolbar-custom', '练习图片工具栏'],
  ['/app/practice/tupu-basics/basics-image-i2i', '练习橘猫换光'],
  ['/app/practice/tupu-commercial-design/design-color-hd', '试调色和验尺寸'],
  ['/app/practice/tupu-commercial-design/design-inpaint-refine', '试圈水瓶和长影'],
  ['/app/practice/tupu-commercial-design/design-poster-layout', '试排香水海报'],
  ['/app/practice/tupu-commercial-design/design-image-layers', '试做图文穿插'],
  ['/app/practice/tupu-basics/basics-video-frames', '试做首尾帧'],
  ['/app/practice/tupu-commercial-design/design-sketch-board', '试做台灯草图'],
  ['/app/practice/tupu-whats-new/whatsnew-layer-split', '试做海报分层'],
  ['/app/practice/tupu-whats-new/whatsnew-transparent-png', '试做透明素材'],
  ['/app/practice/tupu-basics/basics-prompt-models', '试做香水选稿'],
  ['/app/practice/tupu-basics/basics-inspire-agent', '试做音箱提案'],
  ['/app/practice/tupu-whats-new/whatsnew-agent-v2', '试查素材引用'],
  ['/app/practice/tupu-basics/basics-video-edit-audio', '试做短片配音'],
  ['/app/practice/tupu-whats-new/whatsnew-3d-parts-recolor', '试做台灯配色'],
  ['/app/practice/tupu-whats-new/whatsnew-image-editor', '试做花展海报'],
  ['/app/practice/tupu-basics/basics-multi-ref', '试做多图参考'],
  ['/app/practice/tupu-whats-new/whatsnew-seedance-video-edit', '试做拉花视频'],
]);

function CoursePicker({ existing }: { existing: boolean }) {
  const path = useField<string>('practicePath');
  const title = useField<string>('practiceTitle');
  const section = useField<string>('section');
  const chapters = useField<unknown[]>('chapters');
  const { state } = useLocation();
  const disabled = useForm('CoursePicker', form => form.disabled || form.isSubmitting);
  const form = useForm('CoursePicker', state => state.values as Values);
  const rbac = useDocumentRBAC('CoursePicker', state => state);
  if (rbac.isLoading || !(existing ? rbac.canRead : rbac.canCreate)) return null;
  const readable = existing ? rbac.canReadFields : rbac.canCreateFields;
  const writable = existing ? rbac.canUpdateFields : rbac.canCreateFields;
  const visible: Values = {};
  for (const key of ['practicePath', 'section', 'slug', 'video', 'videoUrl', 'chapters'] as const) {
    if (rbac.canUserAction(key, readable, fields[key])) visible[key] = form[key];
  }
  if (!('practicePath' in visible)) return null;
  const canWrite = existing ? rbac.canUpdate : rbac.canCreate;
  const canEdit =
    canWrite && ['practicePath', 'practiceTitle'].every(name => rbac.canUserAction(name, writable, 'string'));
  const canImport =
    canWrite && 'chapters' in visible && rbac.canUserAction('chapters', writable, fields.chapters);
  const topic =
    !existing && canEdit && 'section' in visible && !path.value && !title.value && !section.value
      ? lessons.find(lesson => lesson.path === state?.tupuLesson)
      : undefined;
  const selected = lessons.find(lesson => lesson.path === path.value);
  const { review, welcome, assets, recovery, film } = courseResources(visible);
  const difference = film && compareRecording(visible.chapters, film.chapters);
  return (
    <div className="tupu-course">
      {topic && (
        <div className="tupu-topic">
          <strong>工作台选题</strong>
          <p>{topic.title}</p>
          <p>{ideaFor(topic.path)}</p>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              section.onChange('section', 'academy');
              title.onChange('practiceTitle', topic.title);
              path.onChange('practicePath', topic.path);
            }}
          >
            填入教程栏目和课程
          </button>
        </div>
      )}
      <select
        aria-label="选择互动课程"
        disabled={disabled || !canEdit}
        value={path.value || ''}
        onChange={event => {
          const lesson = lessons.find(item => item.path === event.target.value);
          path.onChange('practicePath', lesson?.path ?? '');
          title.onChange('practiceTitle', lesson?.title ?? '');
        }}
      >
        <option value="">{recovery ? '本机找回旧稿' : assets ? '本机数字资产' : welcome ? '本机第一张画布' : review ? '本机客户演示' : '不关联课程'}</option>
        {path.value && !selected && <option value={path.value}>手动填写的课程</option>}
        {catalog.map(group => (
          <optgroup key={group.group} label={group.group}>
            {group.lessons.map(item => (
              <option key={item.path} value={item.path}>
                {item.title}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {review || welcome || assets || recovery ? (
        <>
          <p>本课在本机演练。主站课程路径和章节里的跟练步骤留空。</p>
          <a href={recovery || assets || welcome || review} target="_blank" rel="noopener noreferrer">
            {recovery ? '试做找回旧稿' : assets ? '试做跨画布取图' : welcome ? '试做第一张画布' : '试做客户演示'} ↗
          </a>
          {!film && 'video' in visible && 'videoUrl' in visible && (
            <p>本课使用自定义视频，请按当前视频核对章节时间。</p>
          )}
        </>
      ) : (
        <p>{selected?.title || '选择后自动填写课程名称和路径，可在正文上方调整。'}</p>
      )}
      {selected && localPractice.has(selected.path) && (
        <a
          href={'/academy/course-' + selected.path.split('/').pop() + '?drill=1'}
          target="_blank"
          rel="noopener noreferrer"
        >
          {localPractice.get(selected.path)} ↗
        </a>
      )}
      {film && (
        <div className="tupu-topic">
          <strong>
            {review ? '设计师录屏' : '学院录屏'} · {film.chapters.length} 章
          </strong>
          {review && <p>文章章节按设计师录屏计时，客户录屏供对照。</p>}
          <a href={film.url} target="_blank" rel="noopener noreferrer">
            {review ? '试播设计师录屏' : '试播本机录屏'} ↗
          </a>
          {'guestUrl' in film && typeof film.guestUrl === 'string' && (
            <a href={film.guestUrl} target="_blank" rel="noopener noreferrer">
              试播客户录屏 ↗
            </a>
          )}
          {canImport && !chapters.value?.length && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => chapters.onChange('chapters', structuredClone(film.chapters))}
            >
              带入视频章节
            </button>
          )}
          {'chapters' in visible && !!chapters.value?.length && (
            <>
              <p>沿用表单中的章节。换片或切换课程后，请重新核对时间点。</p>
              {difference?.chapter && (
                <a
                  href={film.url + (review || welcome || assets || recovery ? '&step=' + difference.chapter : '#t=' + difference.seconds)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  对照录屏第 {difference.chapter} 章 ↗
                </a>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export const coursePanel: PanelComponent = ({ model, activeTab, documentId }) =>
  model === 'api::article.article' && activeTab !== 'published'
    ? { title: '互动课程', content: <CoursePicker existing={!!documentId} /> }
    : null;
