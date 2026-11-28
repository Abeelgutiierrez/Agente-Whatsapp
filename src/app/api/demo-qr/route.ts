import { networkInterfaces } from "node:os";
import { NextResponse, type NextRequest } from "next/server";
import QRCode from "qrcode";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Demo en directo: QR para que el comerciante abra la vista cliente en su propio móvil
// y vea cómo su reserva aparece en la agenda de este ordenador.
// Con PUBLIC_URL (despliegue) se usa esa dirección; en local, la IP de la Wi-Fi.
const VIRTUAL =
  /vethernet|wsl|hyper-v|virtualbox|vmware|vmnet|docker|loopback|bluetooth/i;

function lanAddress(): string {
  const candidates = Object.entries(networkInterfaces()).flatMap(
    ([name, list]) =>
      (list ?? [])
        .filter((a) => a.family === "IPv4" && !a.internal)
        .map((a) => ({ name, address: a.address })),
  );
  const score = ({ name, address }: { name: string; address: string }) =>
    (/wi-?fi|wlan|wireless/i.test(name) ? 4 : 0) +
    (VIRTUAL.test(name) ? -4 : 0) +
    (address.endsWith(".1") ? -1 : 1);
  return (
    candidates.sort((a, b) => score(b) - score(a))[0]?.address ?? "localhost"
  );
}

export async function GET(req: NextRequest) {
  const fixed = (process.env.PUBLIC_URL ?? "").replace(/\/$/, "");
  const port = req.nextUrl.port;
  const base =
    fixed || `http://${lanAddress()}${port ? `:${port}` : ""}`;
  const url = `${base}/demo?vista=cliente`;
  const svg = await QRCode.toString(url, {
    type: "svg",
    margin: 1,
    color: { dark: "#000000", light: "#ffffff" },
  });
  return NextResponse.json(
    { url, svg, lan: !fixed },
    { headers: { "Cache-Control": "no-store" } },
  );
}
