import Image from "next/image";

export function WatchrMark({ height = 16 }: { height?: number }) {
  const width = Math.round((height * 1024) / 442);
  return (
    <Image
      src="/watchr-logo.png"
      alt=""
      width={width}
      height={height}
      priority
      aria-hidden
    />
  );
}
