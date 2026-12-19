import Image from "next/image";

export function WatchrMark({ height = 16 }: { height?: number }) {
  const width = height;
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
