import Image from "next/image";

export default function Page() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-screen-sm flex-col items-center justify-center gap-4 px-4">
      <Image
        src="/kok-wordmark.svg"
        alt="КÖК"
        width={160}
        height={80}
        priority
        className="text-accent"
      />
      <p className="text-sm text-ink-muted">Логбук смены</p>
    </main>
  );
}
