/**
 * Minimal remark plugin that turns [[wiki links]] and ![[embeds]] inside text
 * nodes into ordinary Markdown links/images using fragment URLs. The preview's
 * anchor/image components intercept those URLs and resolve them against the
 * workspace.
 */
import {parseWikiLinkInner} from '../../shared/wikiLinks.js';

const TOKEN_RE = /!\[\[([^\[\]\n]+)\]\]|\[\[([^\[\]\n]+)\]\]/g;
const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i;

function splitText(text) {
  const nodes = [];
  let lastIndex = 0;
  for (const match of text.matchAll(TOKEN_RE)) {
    const start = match.index || 0;
    if (start > lastIndex) {
      nodes.push({type: 'text', value: text.slice(lastIndex, start)});
    }
    const embedInner = match[1];
    const linkInner = match[2];
    const isEmbed = embedInner !== undefined;
    const parsed = parseWikiLinkInner(isEmbed ? embedInner : linkInner);
    if (parsed.target) {
      if (isEmbed && IMAGE_EXT_RE.test(parsed.target)) {
        nodes.push({
          type: 'image',
          url: '#wiki-embed/' + encodeURIComponent(parsed.target),
          alt: parsed.alias || parsed.target,
          title: parsed.alias || parsed.target,
        });
      } else {
        const label = parsed.alias || (parsed.heading ? parsed.target + '#' + parsed.heading : parsed.target);
        nodes.push({
          type: 'link',
          url: '#wiki/' + encodeURIComponent(parsed.target),
          children: [{type: 'text', value: label}],
          data: {wikiTarget: parsed.target, wikiHeading: parsed.heading},
        });
      }
    } else {
      nodes.push({type: 'text', value: match[0]});
    }
    lastIndex = start + match[0].length;
  }
  if (lastIndex < text.length) nodes.push({type: 'text', value: text.slice(lastIndex)});
  return nodes;
}

function walk(node) {
  if (!Array.isArray(node.children)) return;
  const next = [];
  for (const child of node.children) {
    if (child.type === 'text' && (child.value.includes('[[') || child.value.includes('![['))) {
      const parts = splitText(child.value);
      if (parts.length === 1 && parts[0].type === 'text') {
        next.push(child);
      } else {
        next.push(...parts);
      }
    } else if (child.type !== 'link' && child.type !== 'linkReference') {
      walk(child);
      next.push(child);
    } else {
      next.push(child);
    }
  }
  node.children = next;
}

export default function remarkWikiLinks() {
  return (tree) => {
    walk(tree);
  };
}
