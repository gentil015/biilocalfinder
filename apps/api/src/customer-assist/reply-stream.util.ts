/**
 * Extracts the value of the `"reply"` string from a JSON object while it is
 * still streaming. The model is asked to emit `{"reply":"...",...}` first,
 * so the visible answer can be rendered token by token without ever exposing
 * the surrounding JSON (service keys, links, actions, internal fields).
 *
 * The scanner is byte-chunk safe: a split escape sequence or `"reply"` key is
 * buffered until the next chunk. Malformed output simply stops emitting; the
 * caller still validates the complete JSON at the end.
 */
export class ReplyStreamExtractor {
  private raw = '';
  private scan = 0;
  private phase: 'seek' | 'inString' | 'done' = 'seek';
  value = '';

  /** Feed a raw model chunk; returns only the newly decoded reply text. */
  push(chunk: string): string {
    if (!chunk || this.phase === 'done') return '';
    this.raw += chunk;
    let out = '';

    while (this.scan < this.raw.length) {
      if (this.phase === 'seek') {
        const key = this.raw.indexOf('"reply"', this.scan);
        if (key === -1) {
          // Keep the last few chars so a key split across chunks is found.
          this.scan = Math.max(this.scan, this.raw.length - 8);
          break;
        }
        let i = key + '"reply"'.length;
        while (i < this.raw.length && /\s/.test(this.raw[i])) i++;
        if (i >= this.raw.length) { this.scan = key; break; }
        if (this.raw[i] !== ':') { this.scan = key + 7; continue; }
        i++;
        while (i < this.raw.length && /\s/.test(this.raw[i])) i++;
        if (i >= this.raw.length) { this.scan = key; break; }
        if (this.raw[i] !== '"') { this.scan = key + 7; continue; }
        this.phase = 'inString';
        this.scan = i + 1;
        continue;
      }

      const ch = this.raw[this.scan];
      if (ch === '"') {
        this.phase = 'done';
        this.scan++;
        break;
      }
      if (ch === '\\') {
        if (this.scan + 1 >= this.raw.length) break; // partial escape
        const esc = this.raw[this.scan + 1];
        if (esc === 'u') {
          if (this.scan + 6 > this.raw.length) break; // partial \uXXXX
          const hex = this.raw.slice(this.scan + 2, this.scan + 6);
          if (/^[0-9a-fA-F]{4}$/.test(hex)) {
            out += String.fromCharCode(parseInt(hex, 16));
            this.scan += 6;
            continue;
          }
          this.scan += 2;
          continue;
        }
        const map: Record<string, string> = {
          '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t',
        };
        out += map[esc] ?? esc;
        this.scan += 2;
        continue;
      }
      out += ch;
      this.scan++;
    }

    this.value += out;
    return out;
  }
}
