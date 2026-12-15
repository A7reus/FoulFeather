import { Marked } from 'marked';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safe = (href: string) => /^(https?:|mailto:|tel:|\/(?!\/)|#)/i.test(href.trim());

// Raw HTML is shown as text and only ordinary link types are allowed.
const marked = new Marked({
  gfm: true, breaks: true,
  renderer: {
    html: ({ text }) => esc(text),
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens);
      return safe(href) ? `<a href="${esc(href)}"${/^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : ''}>${text}</a>` : text;
    },
    image: ({ href, text }) => (safe(href) ? `<img src="${esc(href)}" alt="${esc(text)}" loading="lazy">` : esc(text)),
  },
});
export const markdown = (s: string) => marked.parse(s, { async: false });
