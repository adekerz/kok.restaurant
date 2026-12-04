import Image from "next/image";

/** Вордмарк КÖК из фирменного гайдлайна. Цвет наследуется от currentColor. */
export function Wordmark({
  className,
  width = 112,
}: {
  className?: string;
  width?: number;
}) {
  return (
    <Image
      src="/kok-wordmark.svg"
      alt="КÖК"
      width={width}
      height={Math.round((width * 264.3) / 531.1)}
      priority
      className={className}
    />
  );
}
