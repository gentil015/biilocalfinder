/** The root layout cannot know the address, so the language is marked here for the server's HTML. */
export default function KinyarwandaLayout({ children }: { children: React.ReactNode }) {
  return <div lang="rw">{children}</div>;
}
