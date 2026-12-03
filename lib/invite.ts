/** Dove il telefono ricorda chi mi ha invitato, finché non creo il profilo. */
export const INVITE_KEY = "nafas.invito";

export function readInviter(): string | undefined {
  try {
    return localStorage.getItem(INVITE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}
