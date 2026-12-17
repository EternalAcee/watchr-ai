# Watchr AI — Human-Speaker Demo Recording Kit

Purpose: record the submission proof only. Do not add product features while recording.

## Demo promise

Show this exact loop, live:

```text
real event → Watchr ingestion → Nexus Auto explanation → Action Guard decision
→ human admin override → connector applies a real local action → audit trail
```

## Before recording

- Use a clean browser window at 100% zoom.
- Use `https://watchr-ai.vercel.app`.
- Close email, notifications, bookmarks, password prompts, and unrelated tabs.
- Confirm the connector is in **Protect** mode and connected.
- Confirm the incident will show `Agent · nexus`, not `Agent · rules`.
- Use only safe demo data: documentation/test IP `203.0.113.77` and `demo.employee@example.com`.
- Have the connector terminal visible on one side and Watchr on the other.
- Record in 1080p or higher. Say everything yourself; do not use AI voiceover.

## 90–120 second script and shot list

### 1. Hook and problem — 0:00–0:15

**On screen:** Watchr overview or title screen.

Say:

> “I’m [your name], and this is Watchr AI. Small companies see security events everywhere, but nobody has time to read raw logs or decide instantly whether to block a user, IP, or domain. Watchr turns those events into one explainable decision loop.”

### 2. Show the real source — 0:15–0:30

**On screen:** Connector terminal watching a real local log file.

Say:

> “This is not a canned dashboard demo. Watchr Connector is paired to this machine and watching this real log file. Every line here is sent to Watchr as it happens.”

### 3. Trigger the real event — 0:30–0:45

**On screen:** Terminal where the event lines are written.

Run the safe credential-attack sequence below. Five failed logins are followed by a successful login and file download.

Say:

> “I’m writing real events from an application log: repeated failed sign-ins from one IP, a later successful login, then a sensitive file download. That pattern matters because no single line looks like an attack by itself.”

PowerShell example:

```powershell
$ip = "203.0.113.77"
$actor = "demo.employee@example.com"
$file = "customer-export.csv"
$base = (Get-Date).ToUniversalTime()

1..5 | ForEach-Object {
    [PSCustomObject]@{
        eventType = "login_failed"
        actor = $actor
        ip = $ip
        target = "admin portal"
        message = "Invalid password attempt"
        occurredAt = $base.AddSeconds($_).ToString("o")
        metadata = @{ collector = "windows-powershell"; attempt = $_ }
    } | ConvertTo-Json -Compress | Add-Content -Path .\watchr-demo.log
}

[PSCustomObject]@{
    eventType = "login_succeeded"
    actor = $actor
    ip = $ip
    target = "admin portal"
    message = "Sign-in succeeded after failed attempts"
    occurredAt = $base.AddSeconds(8).ToString("o")
    metadata = @{ collector = "windows-powershell" }
} | ConvertTo-Json -Compress | Add-Content -Path .\watchr-demo.log

[PSCustomObject]@{
    eventType = "file_download"
    actor = $actor
    ip = $ip
    target = $file
    message = "Sensitive customer export downloaded"
    occurredAt = $base.AddSeconds(11).ToString("o")
    metadata = @{ collector = "windows-powershell"; fileName = $file }
} | ConvertTo-Json -Compress | Add-Content -Path .\watchr-demo.log
```

### 4. Watchr receives the events — 0:45–1:00

**On screen:** **Live Events**, then the newly detected incident.

Say:

> “The connector sent each line to Watchr. Watchr correlated the failed logins, successful login, and download into one high-risk incident. This is the important part: it explains the story, not just one noisy log line.”

### 5. Nexus Auto explains it — 1:00–1:20

**On screen:** Incident detail with `Agent · nexus`, confidence, evidence, and proposed actions.

Say:

> “Nexus Auto reads the incident evidence and explains what happened in plain English. It proposes blocking the suspicious IP and locking the affected account. Watchr deliberately does not let the model execute whatever it wants; the Action Guard checks every proposal.”

### 6. Action Guard and human override — 1:20–1:40

**On screen:** **Approvals** section.

Say:

> “The Guard paused the high-risk actions for an admin. As the admin, I’ll allow the IP block and stop the account lock if this were a false positive. Either way, Watchr records who decided and why.”

Click **Allow** on the `block_ip` action. Optionally click **Stop** on `lock_account` to demonstrate a reject override.

### 7. Real action delivery — 1:40–1:55

**On screen:** Connector terminal plus the generated local file.

```powershell
Get-Content .\watchr-blocklist.txt -Tail 5
```

Say:

> “Because this connector is in Protect mode, the approved action was delivered to the machine. The connector added the IP to its real local blocklist and acknowledged delivery back to Watchr.”

### 8. Audit trail and close — 1:55–2:10

**On screen:** **Audit Trail**, ending on the Nexus and admin entries.

Say:

> “The full trail is preserved: real event, Nexus explanation, Guard decision, human override, and actual delivery. Watchr makes security automation explainable and reversible for teams without a security operations center.”

## Capture checklist

Record or save each moment:

- [ ] Terminal showing the connector watching the real log file.
- [ ] Real event lines being appended.
- [ ] Connector confirming events were sent.
- [ ] Live Events showing the new events.
- [ ] Incident showing `Agent · nexus`.
- [ ] Approvals showing the Guard reason and pending action.
- [ ] Admin clicking Allow.
- [ ] Connector confirming real delivery.
- [ ] Local `watchr-blocklist.txt` containing the test IP.
- [ ] Audit Trail showing detection, Nexus, decision, and delivery.

## Final safety check before upload

- [ ] No API keys, tokens, pairing codes, email addresses, or private IDs visible.
- [ ] No customer data or real production IPs/accounts.
- [ ] No AI-generated voiceover.
- [ ] Human voice explains the problem, the real input, and the Nexus use.
- [ ] The demo uses production, not Demo Lab.
- [ ] Audio is clear and the video is at least 1080p.
- [ ] Watchr shows the complete live loop without cuts that hide the transition from event to Nexus to real action.
