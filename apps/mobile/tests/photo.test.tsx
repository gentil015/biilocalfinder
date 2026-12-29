import { fireEvent, render } from '@testing-library/react-native';
import { Photo } from '@/src/components/ui/Photo';
import { smallPhoto } from '@/src/utils/photo';

const PHOTO = 'https://br-odd-butterfly-b43yk9wy.storage.c-6.us-east-2.aws.neon.tech/assets/uploads/u1/face.jpg';

jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  return { Image: (props: object) => <View testID="photo" {...props} /> };
});

describe('uploaded photos', () => {
  it('asks for a small copy of our own uploads only', () => {
    expect(smallPhoto(PHOTO, 480)).toBe(`https://biilocalfinder.com/_next/image?url=${encodeURIComponent(PHOTO)}&w=480&q=75`);
    expect(smallPhoto('file:///phone/photo.jpg', 480)).toBe('file:///phone/photo.jpg');
    expect(smallPhoto('https://lh3.googleusercontent.com/a/face', 160)).toBe('https://lh3.googleusercontent.com/a/face');
    expect(smallPhoto(`${PHOTO}?signature=abc`, 160)).toBe(`${PHOTO}?signature=abc`);
  });

  it('shows the original when the small copy fails, and only then reports a failure', async () => {
    const onError = jest.fn();
    const view = await render(<Photo uri={PHOTO} width={160} onError={onError} />);
    expect(view.getByTestId('photo').props.source.uri).toContain('w=160');

    await fireEvent(view.getByTestId('photo'), 'error', {});
    expect(view.getByTestId('photo').props.source).toEqual({ uri: PHOTO });
    expect(onError).not.toHaveBeenCalled();

    await fireEvent(view.getByTestId('photo'), 'error', {});
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
