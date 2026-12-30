import { VoiceController } from './voice.controller';
import { VoiceService } from './voice.service';

describe('voice to text', () => {
  const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0]);
  const file = (over = {}) => ({ buffer: webm, mimetype: 'audio/webm', ...over }) as any;
  let voice: VoiceController;
  let send: jest.SpyInstance;
  const answers = (status: number, body: unknown) => send.mockResolvedValue({ ok: status === 200, status, json: async () => body } as any);

  beforeEach(() => {
    process.env.SPEECH_URL = 'https://speech.example.com';
    process.env.SPEECH_TOKEN = 'secret';
    const service = new VoiceService();
    jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    voice = new VoiceController(service);
    send = jest.spyOn(global, 'fetch');
  });
  afterEach(() => {
    delete process.env.SPEECH_URL;
    delete process.env.SPEECH_TOKEN;
    jest.restoreAllMocks();
  });

  it('is off, and sends nothing, until a speech server is set', async () => {
    delete process.env.SPEECH_URL;
    expect(voice.status()).toEqual({ enabled: false });
    await expect(voice.toText(file())).rejects.toMatchObject({ status: 503 });
    expect(send).not.toHaveBeenCalled();
  });

  it('gives the words back, without phone numbers', async () => {
    answers(200, { text: ' nkeneye umufundi w amazi 0788123456 ' });
    const { text } = await voice.toText(file());
    expect(text).toContain('nkeneye umufundi w amazi');
    expect(text).not.toContain('0788123456');
    expect(send.mock.calls[0][0].toString()).toBe('https://speech.example.com/text');
    expect(send.mock.calls[0][1].headers.Authorization).toBe('Bearer secret');
  });

  it('refuses what is not a recording', async () => {
    await expect(voice.toText(undefined)).rejects.toMatchObject({ status: 400 });
    await expect(voice.toText(file({ buffer: Buffer.from('<html>') }))).rejects.toMatchObject({ status: 400 });
    await expect(voice.toText(file({ mimetype: 'video/webm' }))).rejects.toMatchObject({ status: 400 });
    expect(send).not.toHaveBeenCalled();
  });

  it('says so when nothing was heard, and when the server is away', async () => {
    answers(200, { text: '' });
    await expect(voice.toText(file())).rejects.toMatchObject({ status: 422 });
    answers(422, {});
    await expect(voice.toText(file())).rejects.toMatchObject({ status: 422 });
    answers(500, {});
    await expect(voice.toText(file())).rejects.toMatchObject({ status: 429 });
    send.mockRejectedValue(new Error('timeout'));
    await expect(voice.toText(file())).rejects.toMatchObject({ status: 429 });
  });
});
