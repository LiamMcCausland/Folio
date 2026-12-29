/**
 * Minimal YAML frontmatter helpers (no external dependencies).
 *
 * The parser covers everyday note properties: scalars, booleans, numbers,
 * inline arrays (`[a, b]`) and dash lists. The serializer writes a stable
 * block so editing in the properties form never reformats the note body.
 */

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

function parseScalar(raw) {
  let value = String(raw ?? '').trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1).replace(/\\(["'\\])/g, '$1');
  }
  if (/^(true|false)$/i.test(value)) return value.toLowerCase() === 'true';
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (value === '' || value === 'null' || value === '~') return '';
  return value;
}

function parseArrayItems(raw) {
  const inner = raw.trim();
  if (!inner) return [];
  return inner.split(',').map((item) => parseScalar(item)).filter((item) => item !== '');
}

/** Parses the YAML subset used by Folio notes. */
export function parseYamlProperties(yaml) {
  const properties = {};
  const lines = String(yaml || '').split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const match = /^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = match[1];
    const rest = match[2].trim();
    if (rest === '') {
      const items = [];
      let lookahead = index + 1;
      while (lookahead < lines.length) {
        const itemMatch = /^\s+-\s*(.*)$/.exec(lines[lookahead]);
        if (!itemMatch) break;
        items.push(parseScalar(itemMatch[1]));
        lookahead += 1;
      }
      if (items.length) {
        properties[key] = items;
        index = lookahead - 1;
      } else {
        properties[key] = '';
      }
    } else if (rest.startsWith('[') && rest.endsWith(']')) {
      properties[key] = parseArrayItems(rest.slice(1, -1));
    } else {
      properties[key] = parseScalar(rest);
    }
  }
  return properties;
}

function serializeScalar(value) {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  const text = String(value ?? '');
  if (text === '') return '""';
  if (
    /^(true|false|null|~|-?\d+(\.\d+)?)$/i.test(text) ||
    /[:#\[\]{},&*!|>'"%@`]/.test(text) ||
    text.trim() !== text ||
    text.startsWith('-')
  ) {
    return JSON.stringify(text);
  }
  return text;
}

/** Serializes properties to a frontmatter block (empty string when no props). */
export function serializeFrontmatter(properties) {
  const entries = Object.entries(properties || {});
  if (!entries.length) return '';
  const lines = entries.map(([key, value]) => {
    if (Array.isArray(value)) {
      return key + ': [' + value.map((item) => serializeScalar(item)).join(', ') + ']';
    }
    return key + ': ' + serializeScalar(value);
  });
  return '---\n' + lines.join('\n') + '\n---\n';
}

/** Splits a note into frontmatter and content without interpreting values. */
export function splitFrontmatter(body) {
  const text = String(body ?? '');
  const match = FRONTMATTER_RE.exec(text);
  if (!match) return {hasFrontmatter: false, yaml: '', content: text, raw: ''};
  return {
    hasFrontmatter: true,
    yaml: match[1],
    content: text.slice(match[0].length),
    raw: match[0],
  };
}

/** Convenience wrapper returning parsed properties plus the Markdown body. */
export function parseFrontmatter(body) {
  const split = splitFrontmatter(body);
  return {
    ...split,
    properties: split.hasFrontmatter ? parseYamlProperties(split.yaml) : {},
  };
}

/** Replaces/creates/removes the frontmatter block, preserving the body. */
export function updateFrontmatter(body, properties) {
  const {hasFrontmatter, content} = splitFrontmatter(body);
  const block = serializeFrontmatter(properties);
  if (!block) {
    if (!hasFrontmatter) return String(body ?? '');
    return content.replace(/^\r?\n/, '');
  }
  const rest = hasFrontmatter ? content : String(body ?? '');
  if (!rest) return block;
  return block + (rest.startsWith('\n') || rest.startsWith('\r') ? '' : '\n') + rest;
}

/** Parses a user-typed property value into a bool/number/array/string. */
export function parsePropertyInput(raw) {
  const text = String(raw ?? '').trim();
  if (text.startsWith('[') && text.endsWith(']')) {
    return parseArrayItems(text.slice(1, -1));
  }
  return parseScalar(text);
}
