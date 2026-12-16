export default function RouteLoader({ title }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <p className="label">
        {title}
        <span className="blink">_</span>
      </p>
    </main>
  );
}
