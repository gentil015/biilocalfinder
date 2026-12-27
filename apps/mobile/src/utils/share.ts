import { Linking, Share } from 'react-native';

/** Opens WhatsApp with the words ready; the person chooses who gets it. */
export const shareOnWhatsApp = (text: string) => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);

/** The phone's own list of ways to share. Closing it is not a problem. */
export const shareAnyWay = (text: string) => Share.share({ message: text }).then(() => undefined, () => undefined);
