// Logo de ANAX dibujado en SVG para que se vea nítido a cualquier tamaño.
// ΛИΛ en el color del texto y la X con su trazo azul por delante.
export const ANAX_BLUE = "#2f7cff";

export function AnaxLogo({
  className,
  title = "ANAX",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="150 400 726 222"
      {...(title
        ? { role: "img", "aria-label": title }
        : { "aria-hidden": true })}
      fill="none"
      stroke="currentColor"
      strokeWidth={44}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M178 594 238 430l62 164" />
      <path d="M365 430v164l105-164v164" />
      <path d="M535 594 597 430l63 164" />
      {/* Trazo blanco de la X, cortado donde pasa el azul */}
      <path d="M722 430l38 50M808 543l37 51" />
      <path d="M845 430 722 594" stroke={ANAX_BLUE} />
    </svg>
  );
}

export function AnaxMark({
  size = 40,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`ana-mark ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <AnaxLogo title="" />
    </span>
  );
}
