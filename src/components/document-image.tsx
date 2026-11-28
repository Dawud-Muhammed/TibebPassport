type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  eager?: boolean;
  className?: string;
};

/** Optimized uploads, print tags and woven illustrations already have their final bytes. */
export function DocumentImage({ eager = false, ...image }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- next/image adds an inline style that the site's nonce policy rejects.
    <img
      {...image}
      alt={image.alt}
      decoding="async"
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
    />
  );
}
