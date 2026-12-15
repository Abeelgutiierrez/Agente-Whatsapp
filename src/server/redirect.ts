import { NextResponse } from "next/server";

// Redirección RELATIVA («/metricas»): el navegador la resuelve contra el
// dominio en el que está. Detrás del proxy de Easypanel, request.url apunta a la
// dirección interna del contenedor (0.0.0.0:3000), así que una URL absoluta
// construida con ella lleva al visitante a una dirección que no existe.
export function redirectTo(path: string, status = 303) {
  return new NextResponse(null, { status, headers: { Location: path } });
}
