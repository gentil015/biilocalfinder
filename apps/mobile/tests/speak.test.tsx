import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';
import { SpeakKinyarwanda } from '@/src/components/domain/SpeakKinyarwanda';
import { I18nProvider } from '@/src/i18n';
import { voiceApi } from '@/src/services/api/endpoints/voice';
import { ApiError } from '@/src/services/api/errors';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { withSpoken } from '@/src/utils/spoken';

jest.mock('@/src/components/chat/Voice', () => {
  const { Text: Fake } = jest.requireActual('react-native');
  return { VoiceRecorder: ({ onSend }: any) => <Fake onPress={() => onSend({ uri: 'file://a', name: 'voice.m4a', type: 'audio/mp4', durationMs: 3000 })}>stop</Fake> };
});
jest.mock('@/src/services/api/endpoints/voice', () => ({ voiceApi: { enabled: jest.fn(), toText: jest.fn() } }));
const api = voiceApi as jest.Mocked<typeof voiceApi>;

function Box() {
  const [value, setValue] = useState('Mwaramutse');
  return <><Text testID="box">{value}</Text><SpeakKinyarwanda value={value} onChange={setValue} maxLength={500} /></>;
}
const show = () => render(<I18nProvider><ThemeProvider><Box /></ThemeProvider></I18nProvider>);

describe('Speak Kinyarwanda', () => {
  it('is not there without a speech server', async () => {
    api.enabled.mockResolvedValue(false);
    await show();
    await waitFor(() => expect(api.enabled).toHaveBeenCalled());
    expect(screen.queryByText('Speak Kinyarwanda')).toBeNull();
  });

  it('puts the words in the box to check, and speaking again replaces only them', async () => {
    api.enabled.mockResolvedValue(true);
    api.toText.mockResolvedValueOnce({ text: 'nkeneye umufundi' }).mockResolvedValueOnce({ text: 'nkeneye umutetsi' });
    await show();
    await fireEvent.press(await screen.findByText('Speak Kinyarwanda'));
    await fireEvent.press(screen.getByText('stop'));
    await waitFor(() => expect(screen.getByTestId('box').props.children).toBe('Mwaramutse nkeneye umufundi'));
    expect(screen.getByText(/correct them/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Speak again'));
    await fireEvent.press(screen.getByText('stop'));
    await waitFor(() => expect(screen.getByTestId('box').props.children).toBe('Mwaramutse nkeneye umutetsi'));
  });

  it('keeps the box as it is when nothing was heard', async () => {
    api.enabled.mockResolvedValue(true);
    api.toText.mockRejectedValueOnce(new ApiError(422, 'x'));
    await show();
    await fireEvent.press(await screen.findByText('Speak Kinyarwanda'));
    await fireEvent.press(screen.getByText('stop'));
    await waitFor(() => expect(screen.getByText(/did not hear any words/)).toBeTruthy());
    expect(screen.getByTestId('box').props.children).toBe('Mwaramutse');
  });

  it('never cuts what was typed by mistake', () => {
    expect(withSpoken('a $& b', '', 'c', 500)).toBe('a $& b c');
    expect(withSpoken('x old y', 'old', '$& new', 500)).toBe('x $& new y');
    expect(withSpoken('changed', 'old', 'new', 500)).toBe('changed new');
    expect(withSpoken('', '', 'abcdef', 3)).toBe('abc');
  });
});
