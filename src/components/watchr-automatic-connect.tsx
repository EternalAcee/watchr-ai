"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bot,
  Check,
  ChevronRight,
  Cloud,
  Database,
  Flame,
  Globe,
  HelpCircle,
  Laptop,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";
import { launcherDownload, safeWatchrBaseUrl } from "@/lib/watchr/connect-flow";
import {
  providerLabels,
  type ProviderId,
  type ProviderProject,
} from "@/lib/watchr/providers/types";

type Step = "location" | "hosting" | "provider" | "projects" | "own-server" | "unsure";

interface ConnectorInfo {
  id: string;
  name: string;
  pairingCode: string;
  pairingExpiresAt: string;
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ChoiceCard({
  icon,
  title,
  description,
  onClick,
  recommended = false,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  recommended?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-black/15 p-4 text-left transition hover:border-[#9ff06b]/35 hover:bg-[#9ff06b]/[0.045]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/8 bg-white/[0.03] text-[#b8ff88]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
          {title}
          {recommended ? (
            <span className="rounded-full border border-[#9ff06b]/25 bg-[#9ff06b]/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#b8ff88]">
              Recommended
            </span>
          ) : null}
        </span>
        <span className="mt-1 block text-xs leading-5 text-white/42">{description}</span>
      </span>
      <ChevronRight
        className="mt-2 size-4 shrink-0 text-white/20 transition group-hover:text-[#b8ff88]"
        aria-hidden
      />
    </button>
  );
}

export function WatchrAutomaticConnect({
  connector,
  baseUrl,
  configuredProviders,
  initialProvider,
  initialError,
  onConnected,
  onBack,
}: {
  connector: ConnectorInfo;
  baseUrl: string;
  configuredProviders: ProviderId[];
  initialProvider?: ProviderId | null;
  initialError?: string | null;
  onConnected: () => Promise<void> | void;
  onBack: () => void;
}) {
  const [step, setStep] = useState<Step>(() => {
    if (initialProvider && initialError) return "provider";
    if (initialProvider) return "projects";
    return "location";
  });
  const [provider, setProvider] = useState<ProviderId | null>(initialProvider ?? null);
  const [projects, setProjects] = useState<ProviderProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(Boolean(initialProvider));
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [projectSearch, setProjectSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const base = safeWatchrBaseUrl(baseUrl);
  const expires = new Date(connector.pairingExpiresAt);
  const expiresLabel =
    connector.pairingCode && !Number.isNaN(expires.getTime())
      ? `Expires ${expires.toISOString().slice(11, 19)} UTC`
      : "";

  useEffect(() => {
    if (step !== "projects" || !provider) return;
    let cancelled = false;
    fetch(
      `/api/provider-connections/${provider}/projects?connectorId=${encodeURIComponent(
        connector.id,
      )}`,
      { cache: "no-store" },
    )
      .then(async (response) => {
        const data = (await response.json()) as {
          projects?: ProviderProject[];
          error?: string;
        };
        if (!response.ok || !data.projects) {
          throw new Error(data.error ?? "Could not load your projects.");
        }
        if (!cancelled) setProjects(data.projects);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Could not load your projects.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, [connector.id, provider, step]);

  const filteredProjects = useMemo(() => {
    const needle = projectSearch.trim().toLowerCase();
    if (!needle) return projects;
    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(needle) ||
        (project.detail ?? "").toLowerCase().includes(needle),
    );
  }, [projectSearch, projects]);

  function chooseProvider(next: ProviderId) {
    setProvider(next);
    setProjects([]);
    setSelectedProject(null);
    setProjectSearch("");
    setError(null);
    setStep("provider");
  }

  async function connectProject() {
    if (!provider || !selectedProject) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/provider-connections/${provider}/connect`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ connectorId: connector.id, projectId: selectedProject }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not connect that project.");
      await onConnected();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not connect that project.");
      setBusy(false);
    }
  }

  function downloadOwnServerLauncher() {
    const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const file = launcherDownload(isMac ? "mac" : "windows", {
      connectorName: connector.name,
      pairingCode: connector.pairingCode,
      baseUrl: base,
    });
    downloadFile(file.filename, file.content, file.mimeType);
    setDownloaded(true);
  }

  const providerConfigured = provider ? configuredProviders.includes(provider) : false;

  return (
    <div className="space-y-5">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-400/25 bg-red-400/10 px-3.5 py-3 text-sm text-red-200"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (step === "location") onBack();
            else if (step === "projects") setStep("provider");
            else if (step === "hosting" || step === "provider") setStep("location");
            else if (step === "unsure" || step === "own-server") setStep("location");
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs text-white/40 transition hover:text-white/75"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {step === "location" ? "Back to connection options" : "Back"}
        </button>
        {connector.pairingCode ? (
          <div className="flex items-center gap-2 rounded-full border border-[#9ff06b]/20 bg-[#9ff06b]/[0.055] px-3 py-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/35">
              Pairing code
            </span>
            <span className="font-mono text-sm font-semibold tracking-[0.1em] text-[#d6ffb7]">
              {connector.pairingCode}
            </span>
            {expiresLabel ? (
              <span className="hidden text-[10px] text-white/30 sm:inline">{expiresLabel}</span>
            ) : null}
          </div>
        ) : null}
      </div>

      {step === "location" ? (
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
            Connect automatically
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-white">
            Where does your app live?
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            Choose one. Watchr shows only the sign-in and project picker that applies.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ChoiceCard
              icon={<Database className="size-5" aria-hidden />}
              title="Supabase"
              description="Sign in to Supabase, choose your project, then Connect."
              onClick={() => chooseProvider("supabase")}
              recommended
            />
            <ChoiceCard
              icon={<Flame className="size-5" aria-hidden />}
              title="Firebase"
              description="Sign in to Firebase, choose your project, then Connect."
              onClick={() => chooseProvider("firebase")}
            />
            <ChoiceCard
              icon={<Cloud className="size-5" aria-hidden />}
              title="Website hosting"
              description="Vercel, Netlify, or Cloudflare. Choose your hosted project."
              onClick={() => setStep("hosting")}
            />
            <ChoiceCard
              icon={<Laptop className="size-5" aria-hidden />}
              title="My own computer/server"
              description="Download Watchr Connect and choose your app folder. No .log file needed."
              onClick={() => setStep("own-server")}
            />
            <div className="sm:col-span-2">
              <ChoiceCard
                icon={<HelpCircle className="size-5" aria-hidden />}
                title="I'm not sure"
                description="Answer two plain questions and Watchr will point you to the right place."
                onClick={() => setStep("unsure")}
              />
            </div>
          </div>
        </div>
      ) : null}

      {step === "hosting" ? (
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
            Website hosting
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-white">
            Where is your website hosted?
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ChoiceCard
              icon={<Globe className="size-5" aria-hidden />}
              title="Vercel"
              description="Sign in to Vercel and choose a project."
              onClick={() => chooseProvider("vercel")}
            />
            <ChoiceCard
              icon={<Globe className="size-5" aria-hidden />}
              title="Netlify"
              description="Sign in to Netlify and choose a site."
              onClick={() => chooseProvider("netlify")}
            />
            <ChoiceCard
              icon={<Cloud className="size-5" aria-hidden />}
              title="Cloudflare"
              description="Sign in to Cloudflare and choose a project."
              onClick={() => chooseProvider("cloudflare")}
            />
          </div>
          <p className="mt-4 text-xs leading-5 text-white/35">
            Using your own domain? Choose the platform hosting it, or{" "}
            <button
              type="button"
              onClick={() => setStep("own-server")}
              className="text-white/65 underline decoration-white/20 underline-offset-2 hover:text-white"
            >
              My own computer/server
            </button>{" "}
            if you run the app yourself.
          </p>
        </div>
      ) : null}

      {step === "unsure" ? (
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
            I&apos;m not sure
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-white">
            Let&apos;s find where your app lives.
          </h2>
          <p className="mt-2 text-sm leading-6 text-white/45">
            Pick the sentence that sounds most like your app.
          </p>
          <div className="mt-5 space-y-3">
            <ChoiceCard
              icon={<Database className="size-5" aria-hidden />}
              title="My logins and database are in Supabase"
              description="Connect your Supabase project."
              onClick={() => chooseProvider("supabase")}
            />
            <ChoiceCard
              icon={<Flame className="size-5" aria-hidden />}
              title="My app uses Firebase"
              description="Connect your Firebase project."
              onClick={() => chooseProvider("firebase")}
            />
            <ChoiceCard
              icon={<Cloud className="size-5" aria-hidden />}
              title="My website is on Vercel, Netlify, or Cloudflare"
              description="Choose your hosting project."
              onClick={() => setStep("hosting")}
            />
            <ChoiceCard
              icon={<Laptop className="size-5" aria-hidden />}
              title="My app runs on my own computer or server"
              description="Use Watchr Connect to read and start your app folder."
              onClick={() => setStep("own-server")}
            />
            <div className="rounded-2xl border border-white/8 bg-black/15 p-4">
              <p className="flex items-center gap-2 text-sm font-medium text-white">
                <Bot className="size-4 text-[#b8ff88]" aria-hidden />
                I still don&apos;t know
              </p>
              <p className="mt-1 text-xs leading-5 text-white/42">
                Go back and choose <span className="text-white/70">Connect with AI</span>.
                It can inspect your app and set up the right connection.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {step === "provider" && provider ? (
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
            {providerLabels[provider]}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-white">
            Connect {providerLabels[provider]}.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            Sign in to {providerLabels[provider]} → choose your project → Connect.
            No code or snippets.
          </p>
          <div className="mt-6 rounded-2xl border border-[#9ff06b]/20 bg-[#9ff06b]/[0.045] p-5">
            {providerConfigured ? (
              <>
                <p className="text-sm text-white/65">
                  Watchr opens {providerLabels[provider]} in this browser and asks you
                  to approve the connection.
                </p>
                <a
                  href={`/api/provider-connections/${provider}/start?connectorId=${encodeURIComponent(
                    connector.id,
                  )}`}
                  className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88]"
                >
                  Continue with {providerLabels[provider]}
                  <ChevronRight className="size-4" aria-hidden />
                </a>
              </>
            ) : (
              <>
                <p className="text-sm text-white/65">
                  {provider === "netlify"
                    ? "Netlify's public API does not expose runtime security logs yet."
                    : provider === "vercel"
                      ? "Vercel project access is still in private beta on this account, so automatic project selection is not enabled yet."
                    : `${providerLabels[provider]} sign-in is not switched on yet.`}
                </p>
                <p className="mt-1 text-xs leading-5 text-white/40">
                  Go back and choose <span className="text-white/70">Connect with AI</span>{" "}
                  for this app.
                </p>
              </>
            )}
          </div>
        </div>
      ) : null}

      {step === "projects" && provider ? (
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
            Choose your project
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-white">
            Which {providerLabels[provider]} project should Watchr watch?
          </h2>
          <p className="mt-2 text-sm leading-6 text-white/45">
            Pick the project, then click Connect. Your dashboard opens immediately.
          </p>
          {loadingProjects ? (
            <div className="mt-6 flex items-center gap-2 rounded-2xl border border-white/8 bg-black/15 p-5 text-sm text-white/50">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Loading your {providerLabels[provider]} projects…
            </div>
          ) : projects.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-5 text-sm leading-6 text-amber-50/80">
              No projects were found for this sign-in. Create a project in{" "}
              {providerLabels[provider]} first, or go back and use Connect with AI.
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {projects.length > 5 ? (
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/25"
                    aria-hidden
                  />
                  <input
                    value={projectSearch}
                    onChange={(event) => setProjectSearch(event.target.value)}
                    placeholder="Search projects"
                    className="h-10 w-full rounded-xl border border-white/10 bg-[#07100d] pl-9 pr-3 text-sm text-white outline-none placeholder:text-white/25 focus:border-[#9ff06b]/60"
                  />
                </div>
              ) : null}
              <div className="grid max-h-72 grid-cols-1 gap-2 overflow-auto pr-1 sm:grid-cols-2">
                {filteredProjects.map((project) => {
                  const active = selectedProject === project.id;
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => setSelectedProject(project.id)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                        active
                          ? "border-[#9ff06b]/45 bg-[#9ff06b]/[0.07]"
                          : "border-white/8 bg-black/15 hover:border-white/15"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-white">
                          {project.name}
                        </span>
                        {project.detail ? (
                          <span className="mt-0.5 block truncate text-[11px] text-white/35">
                            {project.detail}
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded border ${
                          active
                            ? "border-[#9ff06b] bg-[#9ff06b] text-[#07100d]"
                            : "border-white/15"
                        }`}
                      >
                        {active ? <Check className="size-3.5" aria-hidden /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
              {filteredProjects.length === 0 ? (
                <p className="text-xs text-white/35">No projects match that search.</p>
              ) : null}
              <button
                type="button"
                onClick={() => void connectProject()}
                disabled={!selectedProject || busy}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88] disabled:opacity-45"
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Connect project
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          )}
        </div>
      ) : null}

      {step === "own-server" ? (
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9ff06b]">
            My own computer/server
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-white">
            Let Watchr read your app folder.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            Download Watchr Connect, open it, and choose the folder containing your
            app. Watchr finds how to start it and attaches automatically. No{" "}
            <code>.log</code> file is needed.
          </p>
          <div className="mt-6 rounded-2xl border border-[#9ff06b]/25 bg-[#9ff06b]/[0.055] p-5">
            <button
              type="button"
              onClick={downloadOwnServerLauncher}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#9ff06b] px-5 text-sm font-semibold text-[#07100d] transition hover:bg-[#b8ff88]"
            >
              <Laptop className="size-4" aria-hidden />
              Download Watchr Connect
            </button>
            <p className="mt-3 text-xs leading-5 text-white/40">
              Node.js is needed once; the launcher tells you if it is missing.
              It reads the folder locally and only sends security events to Watchr.
            </p>
          </div>
          {downloaded ? (
            <ol className="mt-4 grid gap-2 rounded-2xl border border-white/8 bg-black/15 p-4 text-xs leading-5 text-white/55 sm:grid-cols-3">
              <li>
                <span className="font-mono text-[#b8ff88]">1.</span> Open the downloaded
                Watchr Connect.
              </li>
              <li>
                <span className="font-mono text-[#b8ff88]">2.</span> Choose your app
                folder.
              </li>
              <li>
                <span className="font-mono text-[#b8ff88]">3.</span> Keep the window open
                while your app runs.
              </li>
            </ol>
          ) : null}
          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-white/35">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-[#9ff06b]" aria-hidden />
            If Watchr cannot start that app type automatically, it stops before pairing
            and tells you to use Connect with AI instead.
          </p>
        </div>
      ) : null}
    </div>
  );
}
