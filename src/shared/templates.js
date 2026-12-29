/**
 * Tiny, dependency-free template renderer for daily notes.
 *
 * Supported variables:
 *   {{date}} / {{date:YYYY-MM-DD}} / {{date:dddd, MMMM D}}  (common tokens)
 *   {{time}}  {{title}}  {{weekday}}  {{yesterday}}  {{tomorrow}}
 * Unknown variables are left untouched so templates fail softly.
 */

export const DEFAULT_DAILY_TEMPLATE = `# {{title}}

{{date:dddd, MMMM D, YYYY}}

## Plan

- [ ] 

## Notes

## Reflection

---
[[{{yesterday}}|Yesterday]] · [[{{tomorrow}}|Tomorrow]]
`;

export const TEMPLATE_VARIABLES_HELP =
  '{{date}}, {{date:YYYY-MM-DD}}, {{date:dddd MMMM D}}, {{time}}, {{title}}, {{weekday}}, {{yesterday}}, {{tomorrow}}';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MONTHS_SHORT = MONTHS.map((name) => name.slice(0, 3));
const DAYS_SHORT = DAYS.map((name) => name.slice(0, 3));
const pad2 = (value) => String(value).padStart(2, '0');

export function localDateString(date = new Date()) {
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}

export function localTimeString(date = new Date()) {
  return pad2(date.getHours()) + ':' + pad2(date.getMinutes());
}

/** Formats a date with a small Moment-style token subset. */
export function formatDate(date, format = 'YYYY-MM-DD') {
  return String(format).replace(
    /YYYY|MMMM|dddd|MMM|ddd|YY|MM|DD|HH|hh|mm|ss|M|D|H|h/g,
    (token) => {
      switch (token) {
        case 'YYYY': return String(date.getFullYear());
        case 'YY': return String(date.getFullYear()).slice(-2);
        case 'MMMM': return MONTHS[date.getMonth()];
        case 'MMM': return MONTHS_SHORT[date.getMonth()];
        case 'MM': return pad2(date.getMonth() + 1);
        case 'M': return String(date.getMonth() + 1);
        case 'DD': return pad2(date.getDate());
        case 'D': return String(date.getDate());
        case 'dddd': return DAYS[date.getDay()];
        case 'ddd': return DAYS_SHORT[date.getDay()];
        case 'HH': return pad2(date.getHours());
        case 'H': return String(date.getHours());
        case 'hh': return pad2(((date.getHours() + 11) % 12) + 1);
        case 'h': return String(((date.getHours() + 11) % 12) + 1);
        case 'mm': return pad2(date.getMinutes());
        case 'ss': return pad2(date.getSeconds());
        default: return token;
      }
    },
  );
}

function parseDate(value) {
  if (value instanceof Date) return value;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Date();
}

export function addDays(date, amount) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + amount);
  return next;
}

/**
 * Renders a template with date/note variables.
 * @param {string} template
 * @param {{date?: Date|string, now?: Date, title?: string}} [context]
 */
export function renderTemplate(template, context = {}) {
  const now = context.now instanceof Date ? context.now : new Date();
  const date = context.date !== undefined ? parseDate(context.date) : now;
  const dateValue = localDateString(date);
  const timeValue = localTimeString(now);
  return String(template ?? '').replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (match, expression) => {
    const [rawName, ...rest] = expression.split(':');
    const key = rawName.trim().toLowerCase();
    const format = rest.join(':').trim();
    switch (key) {
      case 'date':
        return formatDate(date, format || 'YYYY-MM-DD');
      case 'time':
        return timeValue;
      case 'title':
        return context.title || dateValue;
      case 'filename':
        return context.title || dateValue;
      case 'weekday':
        return formatDate(date, 'dddd');
      case 'yesterday':
        return formatDate(addDays(date, -1), format || 'YYYY-MM-DD');
      case 'tomorrow':
        return formatDate(addDays(date, 1), format || 'YYYY-MM-DD');
      default:
        return match;
    }
  });
}
