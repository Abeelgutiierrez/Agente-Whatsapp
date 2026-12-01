import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { getStore, LOCAL_SID } from "@/server/db";
import { availability } from "@/domain/availability";
import {
  createBooking,
  changeBooking,
  publicBooking,
  lookupBooking,
  updateClient,
  updateConfig,
  simulateMessage,
  personalize,
  emptyAgenda,
  loadSample,
  DomainError,
} from "@/domain/operations";
import {
  broadcast,
  conversationAction,
  escalate,
  manageTranscript,
  notifyWaitlist,
  recordConversation,
} from "@/domain/conversations";
import { dayKey, nextDay } from "@/domain/time";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
// Sesión de demo del visitante (la cookie la asigna src/proxy.ts).
function session(request: NextRequest) {
  const sid = request.cookies.get("demo_sid")?.value || LOCAL_SID;
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "";
  return { sid, ip };
}
function failure(error: unknown) {
  if (error instanceof ZodError)
    return json({ error: error.issues.map((i) => i.message).join(" ") }, 400);
  if (error instanceof DomainError)
    return json({ error: error.message }, error.status);
  console.error(
    "Error local de aplicación:",
    error instanceof Error ? error.message : "Error desconocido",
  );
  return json(
    {
      error:
        "No hemos podido guardar el cambio. Inténtalo de nuevo; tus datos no se han borrado.",
    },
    500,
  );
}
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    const path = (await context.params).path.join("/");
    const { sid, ip } = session(request);
    const state = getStore().read(sid, ip);
    const q = request.nextUrl.searchParams;
    if (path === "config")
      return json({
        business: state.business,
        meta: state.meta,
        services: state.services.filter((s) => s.active),
        professionals: state.professionals.filter((p) => p.active),
      });
    if (path === "business")
      return json(
        q.get("revision") === String(state.meta.revision)
          ? { unchanged: true }
          : { ...state, operations: [] },
      );
    if (path === "availability" || path === "business-availability") {
      const serviceId = z.string().min(1).parse(q.get("serviceId"));
      const from = z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .parse(q.get("from") || dayKey(state.meta.now));
      const days = z.coerce
        .number()
        .int()
        .min(1)
        .max(61)
        .parse(q.get("days") || 7);
      // Exclusión de la cita en gestión solo después de verificar localizador y teléfono.
      const existing =
        path === "business-availability"
          ? state.bookings.find((b) => b.id === q.get("bookingId"))
          : q.get("code")
            ? lookupBooking(state, q.get("code")!, q.get("phone") || "")
            : undefined;
      return json(
        Array.from({ length: days }, (_, i) =>
          availability(
            state,
            serviceId,
            nextDay(from, i),
            q.get("professionalId") || undefined,
            existing?.id,
            existing,
          ),
        ),
      );
    }
    return json({ error: "No encontramos esa página." }, 404);
  } catch (error) {
    return failure(error);
  }
}
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host"))
      return json({ error: "Abre esta acción desde la aplicación." }, 403);
    const path = (await context.params).path.join("/");
    const body = await request.json();
    const { sid, ip } = session(request);
    const store = getStore();
    const mutate = <T>(action: Parameters<typeof store.mutate<T>>[0]) =>
      store.mutate(action, sid, ip);
    if (path === "bookings")
      return json(
        mutate((state) => publicBooking(state, createBooking(state, body))),
        201,
      );
    // «Hablar con una persona» desde el chat: conversación escalada.
    if (path === "conversations")
      return json(
        mutate((state) => ({ id: escalate(state, body).id })),
        201,
      );
    if (path === "manage") {
      const credentials = z
        .object({
          code: z.string(),
          phone: z.string(),
          action: z.enum(["lookup", "change", "cancel"]).default("lookup"),
        })
        .parse(body);
      if (credentials.action === "lookup") {
        const state = store.read(sid, ip);
        return json(
          publicBooking(
            state,
            lookupBooking(state, credentials.code, credentials.phone),
          ),
        );
      }
      return json(
        mutate((state) => {
          const original = lookupBooking(
            state,
            credentials.code,
            credentials.phone,
          );
          const changed = changeBooking(
            state,
            {
              ...body.change,
              id: original.id,
              ...(credentials.action === "cancel"
                ? { status: "cancelada" }
                : {}),
            },
            "Cliente",
          );
          const kind =
            credentials.action === "cancel" ? "cancelacion" : "cambio";
          recordConversation(state, {
            clientId: changed.clientId,
            bookingId: changed.id,
            status: kind,
            transcript: manageTranscript(kind, changed.code, changed.start),
          });
          return publicBooking(state, changed);
        }),
      );
    }
    if (path === "admin") {
      if (body.action === "reset") {
        if (body.confirmation !== "RESTABLECER")
          throw new DomainError(
            "Escribe RESTABLECER para recuperar los datos iniciales.",
          );
        return json(store.reset(undefined, sid, ip));
      }
      // Cambios de datos de golpe: el límite de reservas empieza de nuevo.
      if (body.action === "personalize")
        return json(store.replace((s) => personalize(s, body.data), sid, ip));
      if (body.action === "clear")
        return json(
          store.replace((s) => emptyAgenda(s).meta, sid, ip),
        );
      if (body.action === "sample")
        return json(store.replace((s) => loadSample(s).meta, sid, ip));
      return json(
        mutate((state) => {
          if (body.action === "book")
            return createBooking(state, body.data, "Negocio");
          if (body.action === "change") return changeBooking(state, body.data);
          if (body.action === "client") return updateClient(state, body.data);
          if (body.action === "config") return updateConfig(state, body.data);
          if (body.action === "message")
            return simulateMessage(state, body.data);
          if (body.action === "conversation")
            return conversationAction(state, body.data);
          if (body.action === "broadcast") return broadcast(state, body.data);
          if (body.action === "waitlist")
            return notifyWaitlist(state, body.data);
          throw new DomainError("Esta acción no está disponible.");
        }),
      );
    }
    return json({ error: "Acción no encontrada." }, 404);
  } catch (error) {
    return failure(error);
  }
}
