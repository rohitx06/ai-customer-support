import { useEffect, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  CircleAlert,
  Headphones,
  Inbox,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { basicAuth, date, label, request, Unauthorized } from "@/lib/support"
import type { Entry, Message, SupportEvent, Ticket } from "@/lib/support"

const storageKey = "support-dashboard-auth"
const navigation = [
  {
    key: "tickets",
    title: "Tickets",
    icon: Inbox,
    description: "Review customer conversations and follow up on escalations.",
  },
  {
    key: "events",
    title: "Activity",
    icon: Activity,
    description: "Track inbox processing, attempts, and failures.",
  },
  {
    key: "knowledge",
    title: "Knowledge base",
    icon: BookOpen,
    description:
      "Edit the articles the support agent uses to answer customers.",
  },
] as const

type Page = (typeof navigation)[number]["key"]
type Api = <T>(path: string, init?: RequestInit) => Promise<T>
type LoadState<T> = { path: string; data?: T; error?: string }
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong."

function useData<T>(api: Api, path: string, revision: number) {
  const [state, setState] = useState<LoadState<T>>()
  useEffect(() => {
    const controller = new AbortController()
    api<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setState({ path, data })
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setState({ path, error: errorText(error) })
      }
    )
    return () => controller.abort()
  }, [api, path, revision])
  return state?.path === path ? state : undefined
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <Headphones size={20} />
      </span>
      <div>
        Harbor &amp; Pine<small>Support console</small>
      </div>
    </div>
  )
}

function Notice({
  children,
  error = false,
}: {
  children: ReactNode
  error?: boolean
}) {
  return (
    <p
      className={error ? "notice error" : "notice"}
      role={error ? "alert" : "status"}
    >
      {children}
    </p>
  )
}

function Status({ value }: { value: string }) {
  return (
    <span className={`status status-${value}`}>
      <span aria-hidden="true" />
      {label(value)}
    </span>
  )
}

function SignIn({ onLogin }: { onLogin: (auth: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const username = String(fields.get("username"))
    if (username.includes(":")) {
      setError("Usernames cannot contain a colon.")
      return
    }
    const auth = basicAuth(username, String(fields.get("password")))
    setBusy(true)
    setError("")
    try {
      await request(auth, "/login")
      onLogin(auth)
    } catch (error) {
      setError(errorText(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="signin">
      <section className="panel signin-card">
        <Brand />
        <h1>Sign in</h1>
        <form onSubmit={submit} className="fields">
          <label>
            Username
            <input name="username" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <Notice error>{error}</Notice>}
          <Button type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </section>
    </main>
  )
}

function DataState<T>({
  state,
  children,
}: {
  state?: LoadState<T>
  children: (data: T) => ReactNode
}) {
  if (state?.error) return <Notice error>{state.error}</Notice>
  if (state?.data === undefined) return <Notice>Loading…</Notice>
  return children(state.data)
}

function Thread({
  api,
  ticket,
  revision,
  close,
}: {
  api: Api
  ticket: Ticket
  revision: number
  close: () => void
}) {
  const messages = useData<Message[]>(
    api,
    `/tickets/${ticket.id}/messages`,
    revision
  )
  return (
    <section className="panel thread" aria-label="Ticket conversation">
      <div className="panel-heading">
        <div>
          <h2>{ticket.subject || "(No subject)"}</h2>
          <p>{ticket.customer_email}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={close}
          aria-label="Close conversation"
        >
          <X />
        </Button>
      </div>
      <div className="thread-body">
        {ticket.proposed_action && (
          <div className="proposed">
            <CircleAlert size={17} />
            <div>
              <strong>Proposed action</strong>
              <p>{label(ticket.proposed_action)}</p>
            </div>
          </div>
        )}
        <DataState state={messages}>
          {(items) =>
            items.length === 0 ? (
              <Notice>No messages recorded.</Notice>
            ) : (
              items.map((message) => (
                <article
                  key={message.id}
                  className={`message ${message.direction === "out" ? "outgoing" : ""}`}
                >
                  <div className="message-direction">
                    {message.direction === "out" ? (
                      <ArrowUpRight size={14} />
                    ) : (
                      <ArrowDownLeft size={14} />
                    )}
                    {message.direction === "out"
                      ? "Support reply"
                      : "Customer message"}
                  </div>
                  <small>
                    {message.from_address} · {date(message.created_at)}
                  </small>
                  <p>{message.body}</p>
                </article>
              ))
            )
          }
        </DataState>
      </div>
    </section>
  )
}

function Tickets({ api, revision }: { api: Api; revision: number }) {
  const data = useData<Ticket[]>(api, "/tickets", revision)
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("all")
  const [selected, setSelected] = useState<number>()
  return (
    <DataState state={data}>
      {(tickets) => {
        const filtered = tickets.filter(
          (ticket) =>
            (status === "all" || ticket.status === status) &&
            [ticket.subject, ticket.customer_email, ticket.category].some(
              (value) =>
                value?.toLowerCase().includes(query.trim().toLowerCase())
            )
        )
        const active = tickets.find((ticket) => ticket.id === selected)
        return (
          <>
            <div className="metrics" aria-label="Recent ticket totals">
              {[
                { key: "all", name: "Recent tickets", icon: Inbox },
                { key: "open", name: "Open", icon: Mail },
                {
                  key: "escalated",
                  name: "Needs attention",
                  icon: CircleAlert,
                },
                { key: "answered", name: "Answered", icon: ArrowUpRight },
              ].map(({ key, name, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  className="panel metric"
                  aria-pressed={status === key}
                  onClick={() => setStatus(key)}
                >
                  <span>
                    <Icon size={17} />
                    {name}
                  </span>
                  <strong>
                    {key === "all"
                      ? tickets.length
                      : tickets.filter((ticket) => ticket.status === key)
                          .length}
                  </strong>
                </button>
              ))}
            </div>
            <div className={active ? "workspace split" : "workspace"}>
              <section className="panel queue">
                <div className="panel-heading">
                  <h2>
                    Ticket queue{" "}
                    <span className="count">{filtered.length}</span>
                  </h2>
                </div>
                <div className="filters">
                  <label className="search">
                    <Search size={16} />
                    <input
                      aria-label="Search tickets"
                      placeholder="Search tickets"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Ticket status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    <option value="open">Open</option>
                    <option value="escalated">Escalated</option>
                    <option value="answered">Answered</option>
                  </select>
                </div>
                {filtered.length === 0 ? (
                  <Notice>
                    {tickets.length
                      ? "No tickets match these filters."
                      : "No tickets have been recorded yet."}
                  </Notice>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Subject / Customer</th>
                          <th>Category</th>
                          <th>Status</th>
                          <th>Updated</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((ticket) => (
                          <tr
                            key={ticket.id}
                            data-selected={selected === ticket.id}
                          >
                            <td>
                              <button
                                className="ticket-link"
                                aria-expanded={selected === ticket.id}
                                onClick={() => setSelected(ticket.id)}
                              >
                                {ticket.subject || "(No subject)"}
                                <ChevronRight size={14} />
                              </button>
                              <small>{ticket.customer_email}</small>
                            </td>
                            <td>
                              {ticket.category ? label(ticket.category) : "—"}
                            </td>
                            <td>
                              <Status value={ticket.status} />
                            </td>
                            <td className="date">{date(ticket.updated_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
              {active && (
                <Thread
                  key={active.id}
                  api={api}
                  ticket={active}
                  revision={revision}
                  close={() => setSelected(undefined)}
                />
              )}
            </div>
          </>
        )
      }}
    </DataState>
  )
}

function Events({ api, revision }: { api: Api; revision: number }) {
  const data = useData<SupportEvent[]>(api, "/events", revision)
  const [status, setStatus] = useState("all")
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Processing log</h2>
        <select
          aria-label="Event status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="all">All statuses</option>
          {["processing", "processed", "skipped", "failed"].map((item) => (
            <option key={item} value={item}>
              {label(item)}
            </option>
          ))}
        </select>
      </div>
      <DataState state={data}>
        {(events) => {
          const visible = events.filter(
            (event) => status === "all" || status === event.status
          )
          return visible.length === 0 ? (
            <Notice>
              {events.length
                ? "No events match this status."
                : "No inbox activity recorded yet."}
            </Notice>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Message</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Details</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((event) => (
                    <tr key={event.id}>
                      <td className="identifier">{event.gmail_message_id}</td>
                      <td>
                        <Status value={event.status} />
                      </td>
                      <td>{event.attempts}</td>
                      <td>
                        {event.error ? (
                          <details>
                            <summary>View error</summary>
                            <p>{event.error}</p>
                          </details>
                        ) : (
                          event.result?.reason || "—"
                        )}
                      </td>
                      <td className="date">{date(event.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }}
      </DataState>
    </section>
  )
}

function Editor({
  entry,
  api,
  onSaved,
}: {
  entry: Entry
  api: Api
  onSaved: (entry: Entry) => void
}) {
  const [title, setTitle] = useState(entry.title)
  const [content, setContent] = useState(entry.content)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const dirty = title !== entry.title || content !== entry.content
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim() || !content.trim()) return
    setBusy(true)
    setFeedback(undefined)
    try {
      const saved = await api<Entry>(`/knowledge-base/${entry.id}`, {
        method: "PUT",
        body: JSON.stringify({ title: title.trim(), content }),
      })
      setTitle(saved.title)
      setContent(saved.content)
      onSaved(saved)
      setFeedback({ text: "Article saved." })
    } catch (error) {
      setFeedback({ text: errorText(error), error: true })
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="panel" onSubmit={save}>
      <div className="panel-heading">
        <div>
          <h2>Edit article</h2>
          <p>{label(entry.section)}</p>
        </div>
      </div>
      <div className="fields editor">
        <label>
          Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            disabled={busy}
          />
        </label>
        <label>
          Markdown content
          <textarea
            rows={14}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
            disabled={busy}
          />
        </label>
        {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
        <div>
          <Button
            type="submit"
            disabled={!dirty || busy || !title.trim() || !content.trim()}
          >
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  )
}

function Knowledge({ api, revision }: { api: Api; revision: number }) {
  const data = useData<Entry[]>(api, "/knowledge-base", revision)
  const [selected, setSelected] = useState<number>()
  const [saved, setSaved] = useState<Record<number, Entry>>({})
  return (
    <DataState state={data}>
      {(entries) => {
        if (!entries.length)
          return (
            <Notice>No knowledge-base articles have been seeded yet.</Notice>
          )
        const active =
          entries.find((entry) => entry.id === selected) ?? entries[0]
        return (
          <div className="workspace knowledge">
            <section className="panel">
              <div className="panel-heading">
                <h2>
                  Articles <span className="count">{entries.length}</span>
                </h2>
              </div>
              <div className="articles">
                {Array.from(new Set(entries.map((entry) => entry.section))).map(
                  (section) => (
                    <div key={section}>
                      <h3>{label(section)}</h3>
                      {entries
                        .filter((entry) => entry.section === section)
                        .map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            aria-pressed={active.id === entry.id}
                            onClick={() => setSelected(entry.id)}
                          >
                            {(saved[entry.id] ?? entry).title}
                            <ChevronRight size={14} />
                          </button>
                        ))}
                    </div>
                  )
                )}
              </div>
            </section>
            <Editor
              key={active.id}
              entry={saved[active.id] ?? active}
              api={api}
              onSaved={(entry) =>
                setSaved((current) => ({ ...current, [entry.id]: entry }))
              }
            />
          </div>
        )
      }}
    </DataState>
  )
}

function Console({ api, logout }: { api: Api; logout: () => void }) {
  const [page, setPage] = useState<Page>("tickets")
  const [revision, setRevision] = useState(0)
  const [checking, setChecking] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const [confirmPoll, setConfirmPoll] = useState(false)
  const current = navigation.find((item) => item.key === page)!
  const refresh = () => {
    setFeedback(undefined)
    setRevision((value) => value + 1)
  }

  async function poll() {
    setConfirmPoll(false)
    setChecking(true)
    setFeedback(undefined)
    try {
      const { messages } = await api<{ messages: number }>("/poll", {
        method: "POST",
      })
      setRevision((value) => value + 1)
      setFeedback({
        text: messages
          ? `Inbox check finished. ${messages} ${messages === 1 ? "message was" : "messages were"} found. Review activity for outcomes.`
          : "Inbox check finished. No new messages found.",
      })
    } catch (error) {
      setFeedback({ text: errorText(error), error: true })
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="console">
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Support workspace">
          {navigation.map(({ key, title, icon: Icon }) => (
            <button
              type="button"
              key={key}
              aria-current={page === key ? "page" : undefined}
              onClick={() => {
                setPage(key)
                setConfirmPoll(false)
                setFeedback(undefined)
              }}
            >
              <Icon size={18} />
              {title}
            </button>
          ))}
        </nav>
        <button type="button" className="logout" onClick={logout}>
          <LogOut size={17} />
          Sign out
        </button>
      </aside>
      <main className="content">
        <header className="page-heading">
          <div>
            <h1>{current.title}</h1>
            <p>{current.description}</p>
          </div>
          <div className="page-actions">
            <Button variant="outline" onClick={refresh}>
              <RefreshCw />
              Refresh
            </Button>
            {page === "events" && (
              <Button
                onClick={() => setConfirmPoll(true)}
                disabled={checking || confirmPoll}
              >
                <Inbox />
                {checking ? "Checking…" : "Check inbox"}
              </Button>
            )}
          </div>
        </header>
        {confirmPoll && (
          <div
            className="confirmation"
            role="group"
            aria-label="Confirm inbox check"
          >
            <p>
              Checking the connected Gmail inbox can send automatic replies.
            </p>
            <Button variant="outline" onClick={() => setConfirmPoll(false)}>
              Cancel
            </Button>
            <Button onClick={poll}>Run inbox check</Button>
          </div>
        )}
        {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
        {page === "tickets" && <Tickets api={api} revision={revision} />}
        {page === "events" && <Events api={api} revision={revision} />}
        {page === "knowledge" && (
          <Knowledge key={revision} api={api} revision={revision} />
        )}
      </main>
    </div>
  )
}

export default function App() {
  const [auth, setAuth] = useState(() => sessionStorage.getItem(storageKey))
  function login(value: string) {
    sessionStorage.setItem(storageKey, value)
    setAuth(value)
  }
  function logout() {
    sessionStorage.removeItem(storageKey)
    setAuth(null)
  }
  const [api] = useState<Api>(
    () =>
      async <T,>(path: string, init?: RequestInit) => {
        const authorization = sessionStorage.getItem(storageKey)
        if (!authorization) throw new Unauthorized("Please sign in.")
        try {
          return await request<T>(authorization, path, init)
        } catch (error) {
          if (
            error instanceof Unauthorized &&
            sessionStorage.getItem(storageKey) === authorization
          )
            logout()
          throw error
        }
      }
  )
  return auth ? (
    <Console api={api} logout={logout} />
  ) : (
    <SignIn onLogin={login} />
  )
}
