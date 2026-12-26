// Native Admin Tokens also work on the Content Manager API. Apply the same
// restrictions to both entry points, including discardDraft (part of update).
export function allowTokenAction(uid: string, action: string, status?: string) {
  if (!['api::article.article', 'api::category.category', 'api::tag.tag'].includes(uid)) return false;
  if (['findOne', 'findMany', 'findFirst', 'count'].includes(action)) return true;
  return uid === 'api::article.article' && ['create', 'update'].includes(action) && status === 'draft';
}

export const tools = new Set([
  'list_article', 'get_article', 'create_article', 'update_article',
  'list_category', 'get_category', 'list_tag', 'get_tag',
]);
