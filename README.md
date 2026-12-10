# AI customer support

Run `uv sync --locked` to install the Python dependencies.

Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`,
`DATABASE_URL`, and `GOOGLE_API_KEY` in `.env`. Create the Gemini API key
in [Google AI Studio](https://aistudio.google.com/apikey).
The poller uses `google:gemini-3.5-flash-lite` for classification and replies.
To choose another Gemini model, use its `google:` model ID in
`CLASSIFIER_MODEL` or `AGENT_MODEL`. Old OpenAI and Anthropic settings fall
back to Gemini 3.5 Flash-Lite.

The poller sends customer email text to Gemini. Google's free tier may use
that content to improve its products. See [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing).

Apply the SQL migrations in `supabase/migrations` to the configured database,
then seed the support articles from the repository root.

```powershell
uv run --locked python -m scripts.seed_knowledge_base
```

Start the API with `uv run --locked uvicorn app.main:app`. The `/health`
endpoint checks that the API is running.

Start the email worker separately with `uv run --locked python -m app.poller`.
The worker sends replies to matching messages in the configured Gmail inbox.

## Support dashboard

Set `DASHBOARD_USERNAME` (default `admin`) and a strong
`DASHBOARD_PASSWORD` in `.env` before starting FastAPI.

Build the dashboard, start FastAPI, and open
[the dashboard](http://127.0.0.1:8000) in your browser.

```powershell
npm --prefix dashboard ci
npm --prefix dashboard run build
uv run --locked uvicorn app.main:app
```

For frontend development, run `npm --prefix dashboard run dev` alongside
FastAPI and open the URL printed by Vite. The Activity page's manual inbox
check can send replies through the connected account.

When accessing a deployment remotely, use HTTPS or an SSH tunnel so the
dashboard credentials and customer messages travel over an encrypted connection.

### Run the dashboard on a Docker host

On the host, place the runtime `.env` beside the project, keep it readable only
by your account, and run these commands from the project root.

```sh
docker build -t ai-customer-support:dashboard .
docker run -d --name support-dashboard --restart unless-stopped \
  --env-file .env -p 127.0.0.1:8000:8000 ai-customer-support:dashboard
```

From your laptop, forward the dashboard over SSH, replacing
`your-user@your-server` with your server login.

```sh
ssh -N -L 8080:127.0.0.1:8000 your-user@your-server
```

Open [the forwarded dashboard](http://127.0.0.1:8080). This container serves
the dashboard and API. Checking the inbox from the Activity page can send
replies, so use Gmail test-inbox credentials for staging.

### Deploy the dashboard on Render

The [Render Blueprint](render.yaml) creates one Free Docker web service with
the dashboard and API. Push the deployment branch to your Git provider, then
create a Blueprint in Render from that branch. Enter the requested environment
values in Render and use a separate strong dashboard password for the deployment.
Keep the existing Supabase database and Gemini key. The configured Gmail
credentials should point to a test inbox during staging.

Render supplies an HTTPS URL and checks `/health` on port 8000. After the first
deploy, open the URL, sign in, and confirm that tickets and articles load.
Free services sleep after 15 minutes without inbound traffic. The Blueprint
does not run a scheduled poller.
