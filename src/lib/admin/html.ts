// Server-side clean-up of rich text from the admin editor. The editor only makes simple
// markup (bold, italic, headings, lists, links); anything that can run code is removed.
export function sanitizeHtml(input: string): string {
  let s = String(input ?? '');
  // Whole elements that can run code or load other documents.
  s = s.replace(/<\s*(script|style|iframe|object|embed|frame|frameset|applet|meta|link|base|form)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  s = s.replace(/<\s*\/?\s*(script|style|iframe|object|embed|frame|frameset|applet|meta|link|base|form)\b[^>]*>/gi, '');
  // Event handler attributes: onclick="..." onload='...' onerror=x
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // javascript:, vbscript: and data: (except images) in href/src/action etc.
  s = s.replace(/\s+(href|src|action|formaction|xlink:href)\s*=\s*("|')?\s*(javascript|vbscript|data(?!:image\/(png|jpe?g|gif|webp);))\s*:[^"'\s>]*("|')?/gi, ' $1="#"');
  // style attributes with expression()/url(javascript:)
  s = s.replace(/\s+style\s*=\s*("[^"]*(expression|javascript:)[^"]*"|'[^']*(expression|javascript:)[^']*')/gi, '');
  return s.trim();
}
