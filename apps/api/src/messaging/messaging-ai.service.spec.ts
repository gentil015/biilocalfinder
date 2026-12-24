import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { MessagingAiService } from './messaging-ai.service';
import { TranslateMessageDto } from './dto/messaging-ai.dto';

function setup(gatewayText = '{}') {
  const prisma: any = {
    message: { findFirst: jest.fn() },
    conversation: { findUnique: jest.fn() },
  };
  const messaging: any = { assertParticipant: jest.fn().mockResolvedValue({ clientId: 'client-1' }) };
  const gateway: any = {
    generate: jest.fn().mockResolvedValue({
      text: gatewayText,
      provider: 'gemini',
      model: 'gemini-3-flash-preview',
    }),
  };
  const service = new MessagingAiService(prisma, messaging, gateway);
  return { service, prisma, messaging, gateway };
}

const TRANSLATE_DTO: TranslateMessageDto = {
  consentToProcess: true,
  targetLanguage: 'fr',
};

function conversationFixture() {
  return {
    id: 'conv-1',
    participants: [
      { clientId: 'client-1', client: { user: { id: 'user-1', firstName: 'Aline' } }, provider: null },
      { clientId: null, client: null, provider: { id: 'provider-1', businessName: 'Fix It', userId: 'user-2' } },
    ],
    serviceRequest: { title: 'Fix a leaking pipe', description: 'Kitchen sink', service: { name: 'Plumbing' } },
    messages: [
      {
        id: 'msg-2',
        senderId: 'user-2',
        body: 'I can come tomorrow at 10.',
        kind: 'TEXT',
        sender: { firstName: 'Bosco' },
      },
      {
        id: 'msg-1',
        senderId: 'user-1',
        body: 'Hello, my sink is leaking.',
        kind: 'TEXT',
        sender: { firstName: 'Aline' },
      },
    ],
  };
}

describe('MessagingAiService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('checks conversation ownership before translating', async () => {
    const { service, prisma, messaging } = setup(
      JSON.stringify({ translatedText: 'Bonjour', detectedLanguage: 'en' }),
    );
    prisma.message.findFirst.mockResolvedValue({
      id: 'msg-1',
      body: 'Hello',
      kind: 'TEXT',
      senderId: 'user-1',
    });

    await service.translateMessage('conv-1', 'msg-1', 'user-1', TRANSLATE_DTO);

    expect(messaging.assertParticipant).toHaveBeenCalledWith('conv-1', 'user-1');
    expect(prisma.message.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'msg-1', conversationId: 'conv-1', deletedAt: null, latitude: null } }),
    );
  });

  it('returns the translation beside the untouched original and caches it', async () => {
    const { service, prisma } = setup(
      JSON.stringify({ translatedText: 'Bonjour', detectedLanguage: 'en' }),
    );
    prisma.message.findFirst.mockResolvedValue({
      id: 'msg-1',
      body: 'Hello',
      kind: 'TEXT',
      senderId: 'user-1',
    });

    const first = await service.translateMessage('conv-1', 'msg-1', 'user-1', TRANSLATE_DTO);
    expect(first.originalText).toBe('Hello');
    expect(first.translatedText).toBe('Bonjour');
    expect(first.sourceLanguage).toBe('en');
    expect(first.cached).toBe(false);

    const second = await service.translateMessage('conv-1', 'msg-1', 'user-1', TRANSLATE_DTO);
    expect(second.cached).toBe(true);
  });

  it('rejects translation without explicit consent', async () => {
    const { service, prisma } = setup();
    prisma.message.findFirst.mockResolvedValue({ id: 'msg-1', body: 'Hello', kind: 'TEXT' });

    await expect(
      service.translateMessage('conv-1', 'msg-1', 'user-1', { ...TRANSLATE_DTO, consentToProcess: false }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('never lets a non-participant read a thread through the AI endpoints', async () => {
    const { service, messaging } = setup();
    messaging.assertParticipant.mockRejectedValue(new ForbiddenException('Not a participant'));

    await expect(
      service.translateMessage('conv-1', 'msg-1', 'stranger', TRANSLATE_DTO),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.assist('conv-1', 'stranger', { consentToProcess: true, mode: 'summary' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('drafts an editable suggested reply without sending it', async () => {
    const { service, prisma, gateway } = setup(
      JSON.stringify({ draft: 'I am available tomorrow at 10.', notes: 'Confirm the address.' }),
    );
    prisma.conversation.findUnique.mockResolvedValue(conversationFixture());

    const result = await service.assist('conv-1', 'user-1', {
      consentToProcess: true,
      mode: 'suggest-reply',
      language: 'en',
    });

    expect(result.draft).toBe('I am available tomorrow at 10.');
    expect(result.notes).toBe('Confirm the address.');
    // The model saw both sides of the transcript, labelled by speaker.
    const prompt = gateway.generate.mock.calls[0][0].messages[1].content as string;
    expect(prompt).toContain('You: Hello, my sink is leaking.');
    expect(prompt).toContain('Bosco: I can come tomorrow at 10.');
  });

  it('summarizes a conversation and separates confirmed facts from open questions', async () => {
    const { service, prisma } = setup(
      JSON.stringify({
        summary: 'You reported a leak and the provider offered tomorrow at 10.',
        points: ['Leak in the kitchen'],
        openQuestions: ['Is the price agreed?'],
        nextSteps: ['Confirm the visit'],
      }),
    );
    prisma.conversation.findUnique.mockResolvedValue(conversationFixture());

    const result = await service.assist('conv-1', 'user-1', {
      consentToProcess: true,
      mode: 'summary',
      language: 'en',
    });

    expect(result.summary).toContain('leak');
    expect(result.points).toEqual(['Leak in the kitchen']);
    expect(result.openQuestions).toEqual(['Is the price agreed?']);
    expect(result.nextSteps).toEqual(['Confirm the visit']);
  });

  it('returns at most three clarification questions and tolerates junk', async () => {
    const { service, prisma } = setup(
      JSON.stringify({ questions: ['What date?', 42, '', 'Is the price fixed?', 'Who buys materials?', 'Fourth?'] }),
    );
    prisma.conversation.findUnique.mockResolvedValue(conversationFixture());

    const result = await service.assist('conv-1', 'user-1', {
      consentToProcess: true,
      mode: 'clarify',
      language: 'en',
    });

    expect(result.questions).toEqual(['What date?', 'Is the price fixed?', 'Who buys materials?']);
  });
});
