const americanOnly = require('./american-only.js');
const americanToBritishSpelling = require('./american-to-british-spelling.js');
const americanToBritishTitles = require('./american-to-british-titles.js');
const britishOnly = require('./british-only.js');

function invert(obj) {
  const out = {};
  for (const key of Object.keys(obj)) {
    out[obj[key]] = key;
  }
  return out;
}

class Translator {
  constructor() {
    // American -> British: spelling + terms + titles, plus a mapping the
    // provided dictionaries do not contain.
    this.americanToBritish = Object.assign(
      {},
      americanToBritishSpelling,
      americanOnly,
      americanToBritishTitles,
      { 'high tech': 'hi-tech' }
    );
    // British -> American: inverted spelling + inverted terms + the
    // British-only terms as-is + inverted titles, plus the reverse mapping.
    this.britishToAmerican = Object.assign(
      {},
      invert(americanToBritishSpelling),
      invert(americanOnly),
      britishOnly,
      invert(americanToBritishTitles),
      { 'hi-tech': 'high tech' }
    );
  }

  translate(text, locale) {
    const toAmerican = locale === 'british-to-american';
    const dict = toAmerican ? this.britishToAmerican : this.americanToBritish;
    const words = text.split(' ');
    const result = [];
    let i = 0;
    while (i < words.length) {
      const match = this._matchAt(words, i, dict, toAmerican);
      if (match) {
        result.push(match.text);
        i += match.length;
      } else {
        result.push(words[i]);
        i += 1;
      }
    }
    return result.join(' ');
  }

  // Try to match a phrase starting at words[i], longest first (up to 3 words).
  // Returns { text, length } or null.
  _matchAt(words, i, dict, toAmerican) {
    for (let len = 3; len >= 1; len--) {
      if (i + len > words.length) continue;
      const slice = words.slice(i, i + len);
      const last = slice[len - 1];
      const punct = last.match(/([.,?!;:]+)$/);
      const trailing = punct ? punct[1] : '';
      const coreLast = trailing ? last.slice(0, last.length - trailing.length) : last;
      const phrase = slice.slice(0, len - 1).concat([coreLast]).join(' ');
      const key = phrase.toLowerCase();

      // Time, single word only: 12:15 -> 12.15 (to British), 4.30 -> 4:30 (to American).
      if (len === 1) {
        const time = this._timeFor(coreLast, toAmerican);
        if (time !== null) {
          return { text: this._highlight(this._matchCase(coreLast, time)) + trailing, length: 1 };
        }
      }

      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        const replacement = this._matchCase(phrase, dict[key]);
        return { text: this._highlight(replacement) + trailing, length: len };
      }

      // Titles carry their period (e.g. "Mr."), so try the whole word as the key.
      if (len === 1) {
        const fullKey = last.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(dict, fullKey)) {
          const replacement = this._matchCase(last, dict[fullKey]);
          return { text: this._highlight(replacement), length: 1 };
        }
      }
    }
    return null;
  }

  _timeFor(word, toAmerican) {
    if (toAmerican) {
      const m = word.match(/^(\d{1,2})\.(\d{2})$/);
      if (m) return m[1] + ':' + m[2];
    } else {
      const m = word.match(/^(\d{1,2}):(\d{2})$/);
      if (m) return m[1] + '.' + m[2];
    }
    return null;
  }

  // Capitalize the replacement's first letter when the original starts
  // uppercase; lowercase it when the original starts lowercase.
  _matchCase(original, replacement) {
    if (!original || !replacement) return replacement;
    const first = original.charAt(0);
    if (first === first.toUpperCase() && first !== first.toLowerCase()) {
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }
    return replacement.charAt(0).toLowerCase() + replacement.slice(1);
  }

  _highlight(text) {
    return '<span class="highlight">' + text + '</span>';
  }
}

module.exports = Translator;
