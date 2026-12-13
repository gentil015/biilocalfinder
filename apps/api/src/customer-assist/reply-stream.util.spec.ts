import { ReplyStreamExtractor } from './reply-stream.util';

describe('ReplyStreamExtractor', () => {
  it('emits only the reply text and never the surrounding JSON', () => {
    const extractor = new ReplyStreamExtractor();
    const raw =
      '{"reply":"Post a request and providers will send quotes.","language":"en","serviceKeys":["plumbing/leak-detection"]}';

    let visible = '';
    // Feed byte by byte to exercise the split-boundary handling.
    for (const char of raw) visible += extractor.push(char);

    expect(visible).toBe('Post a request and providers will send quotes.');
    expect(extractor.value).toBe('Post a request and providers will send quotes.');
  });

  it('decodes JSON escapes exactly once', () => {
    const extractor = new ReplyStreamExtractor();
    const raw = '{"reply":"Line one\\nLine \\"two\\" costs 5,000 RWF.\\u00e9","language":"en"}';

    let visible = '';
    for (const char of raw) visible += extractor.push(char);

    expect(visible).toBe('Line one\nLine "two" costs 5,000 RWF.é');
  });

  it('stops at the closing quote even when more fields follow', () => {
    const extractor = new ReplyStreamExtractor();
    expect(extractor.push('{"language":"en","reply":"Hello')).toBe('Hello');
    expect(extractor.push(' there","questions":["More?"]}')).toBe(' there');
    expect(extractor.value).toBe('Hello there');
  });

  it('returns nothing when the model omits the reply field', () => {
    const extractor = new ReplyStreamExtractor();
    expect(extractor.push('{"language":"en","questions":[]}')).toBe('');
    expect(extractor.value).toBe('');
  });
});
