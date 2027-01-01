/** The server names an assistant by its address. A program on a computer has none that we can check. */
export const assistantName = (name: string, tr: (text: string) => string) =>
  name === 'own_computer' ? tr('A program on your computer') : name;
