export const teachingFields = ['scenario', 'difficulty', 'prompt', 'chapters'];

// 只追加文章字段，保留原有动作、条件、分类和标签权限。拒绝没有字段白名单的令牌。
export function withTeachingFields(permissions, includeReader = false) {
  const actions = new Set(['read', 'create', 'update'].map(name => 'plugin::content-manager.explorer.' + name));
  return permissions.map(({ action, subject, properties, conditions, actionParameters }) => {
    const rule = { action, subject, properties, conditions, actionParameters };
    if (subject === 'api::article.article' && actions.has(action)) {
      if (!Array.isArray(properties?.fields) || !properties.fields.length) {
        throw Error('本机草稿令牌没有文章字段白名单，未修改。');
      }
      rule.properties = { ...properties, fields: [...new Set([...properties.fields, ...teachingFields, ...(includeReader ? ['readerData','demoVideo'] : [])])] };
    }
    return rule;
  });
}
