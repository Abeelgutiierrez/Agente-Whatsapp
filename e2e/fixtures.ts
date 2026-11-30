import { test as base, expect, type Page } from "@playwright/test";

// Cada visitante de la demo tiene su propia sesión (cookie demo_sid).
// `request` comparte las cookies con la página para hablar con la misma demo.
export const test = base.extend({
  request: async ({ context }, provide) => {
    await provide(context.request);
  },
});
export { expect };

/** Abre el formulario clásico desde el menú "⋯" del chat. */
export async function openBookingForm(page: Page) {
  await page.getByRole("button", { name: "Más opciones" }).click();
  await page
    .getByRole("menuitem", { name: "Reservar con el formulario" })
    .click();
}
