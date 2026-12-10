export type Ticket = {
  id: number
  subject: string
  customer_email: string
  category: string | null
  status: string
  proposed_action: string | null
  updated_at: string
}

export type Message = {
  id: number
  direction: "in" | "out"
  from_address: string
  body: string
  created_at: string
}

export type SupportEvent = {
  id: number
  gmail_message_id: string
  status: string
  attempts: number
  error: string | null
  result: { reason?: string } | null
  created_at: string
}

export type Entry = {
  id: number
  section: string
  title: string
  content: string
}

export class Unauthorized extends Error {}

export function basicAuth(username: string, password: string) {
  const bytes = new TextEncoder().encode(`${username}:${password}`)
  return `Basic ${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))}`
}

export async function request<T>(
  auth: string,
  path: string,
  init?: RequestInit
): Promise<T> {
  const headers = new Headers(init?.headers)
  headers.set("Authorization", auth)
  if (init?.body) headers.set("Content-Type", "application/json")

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
    cache: "no-store",
  })
  if (response.status === 401)
    throw new Unauthorized("Check your username and password.")
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      typeof body?.detail === "string"
        ? body.detail
        : `Request failed (${response.status}).`
    )
  }
  return response.json()
}

export function label(value: string) {
  return value
    .replaceAll("-", " ")
    .replace(/^./, (letter) => letter.toUpperCase())
}

const timestamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})
export function date(value: string) {
  return timestamp.format(new Date(value))
}
