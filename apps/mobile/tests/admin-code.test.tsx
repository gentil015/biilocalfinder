import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AdminCodeStep, adminCodeRequest } from '@/src/components/auth/AdminCodeStep';
import { I18nProvider } from '@/src/i18n';
import { authApi } from '@/src/services/api/endpoints/auth';
import { ApiError } from '@/src/services/api/errors';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

jest.mock('@/src/services/api/endpoints/auth', () => ({ authApi: { adminCode: jest.fn() } }));
const adminCode = authApi.adminCode as jest.Mock;

describe('admin code', () => {
  it('reads the step from the answer of the server, and from nothing else', () => {
    const body = { code: 'ADMIN_CODE_REQUIRED', challenge: 'c1', sentTo: 'ke•••@example.com' };
    expect(adminCodeRequest(new ApiError(403, 'x', undefined, undefined, body.code, body))).toEqual({ challenge: 'c1', sentTo: body.sentTo });
    expect(adminCodeRequest(new ApiError(401, 'Invalid credentials'))).toBeNull();
    expect(adminCodeRequest(new Error('x'))).toBeNull();
  });

  it('sends the code, shows a wrong one, and gives the session on', async () => {
    const onSession = jest.fn().mockResolvedValue(undefined);
    await render(<I18nProvider><ThemeProvider><AdminCodeStep request={{ challenge: 'c1', sentTo: 'ke•••@example.com' }} onSession={onSession} onBack={jest.fn()} /></ThemeProvider></I18nProvider>);
    const type = async (text: string) => {
      await fireEvent.changeText(screen.getByPlaceholderText('123456'), text);
      await fireEvent.press(screen.getByText('Log in'));
    };
    await type('12');
    expect(adminCode).not.toHaveBeenCalled();
    adminCode.mockRejectedValueOnce(new ApiError(401, 'This code is wrong'));
    await type('111111');
    await waitFor(() => expect(screen.getByText('This code is wrong')).toBeTruthy());
    expect(onSession).not.toHaveBeenCalled();
    adminCode.mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' });
    await type('222 222');
    await waitFor(() => expect(onSession).toHaveBeenCalledWith({ accessToken: 'a', refreshToken: 'r' }));
    expect(adminCode).toHaveBeenLastCalledWith({ challenge: 'c1', code: '222222' });
  });
});
