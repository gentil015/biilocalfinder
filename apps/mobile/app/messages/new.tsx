import { Redirect } from 'expo-router';

/** Old links to "new message": a chat starts with a request. */
export default function NewConversationScreen() {
  return <Redirect href="/request/new" />;
}
