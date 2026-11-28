// Identidad común de los productos: monograma ΛИΛ (un solo trazo, puntas redondas) y
// el icono de producto. La empresa firma solo con el monograma, nunca con su nombre.
// Geometría original en Logo/monograma-ana/generar-ana.js (trazo 52, caja 620×205).
// Mismo componente que en Firma (consentimientos-digitales/app/src/components/marca.tsx).

const MONOGRAMA =
  "M74 327 L148 174 L222 327 M284 174 L284 327 L432 174 L432 327 M494 327 L568 174 L642 327";

export function Monograma({
  className,
  title,
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="48 148 620 205"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path
        d={MONOGRAMA}
        fill="none"
        stroke="currentColor"
        strokeWidth={52}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Icono de Reservas: un mensaje con su confirmación, con el mismo remate que el monograma.
export function IconoReservas({ className }: { className?: string }) {
  return (
    <span className={`app-icon ${className ?? ""}`} aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <path d="M8 10 H32 V26 H20 L13 32 V26 H8 Z" />
        <path className="acc" d="M15 18 L19 22 L26 14" />
      </svg>
    </span>
  );
}

export function Producto({ sub }: { sub?: string }) {
  return (
    <div className="producto">
      <IconoReservas />
      <div>
        <b>Reservas</b>
        {sub ? <small>{sub}</small> : null}
      </div>
    </div>
  );
}

// Pie discreto para las pantallas del cliente final.
export function SelloCasa() {
  return (
    <div className="sello-casa">
      <Monograma className="sello-mono" title="ΛИΛ" />
      <span>Reservas</span>
    </div>
  );
}
