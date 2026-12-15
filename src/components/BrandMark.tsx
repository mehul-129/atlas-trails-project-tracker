interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMark({ size = 'md' }: BrandMarkProps) {
  const sizeClass =
    size === 'lg'
      ? 'text-3xl md:text-4xl'
      : size === 'sm'
        ? 'text-xl'
        : 'text-2xl';

  return (
    <span
      className={`font-serif tracking-tight leading-none select-none whitespace-nowrap shrink-0 ${sizeClass}`}
    >
      <span className="font-semibold text-[#C45D28]">Atlas</span>
      <span className="italic font-semibold text-[#8E352E]">Trails</span>
    </span>
  );
}
