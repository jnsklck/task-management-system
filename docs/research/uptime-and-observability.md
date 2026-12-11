# Uptime and observability for ProductivityPad

Research for [Which uptime and observability tools best fit ProductivityPad?](https://github.com/jnsklck/task-management-system/issues/30), checked against provider documentation on 11 December 2026.
The deployment decision stays with [How will ProductivityPad be deployed and monitored on Railway?](https://github.com/jnsklck/task-management-system/issues/29).
Free-account screens, live probes, and email delivery are untested.

## Recommendation

Start with **Upptime on GitHub** for one external HTTPS uptime check, **Healthchecks.io Hobbyist** for the daily backup, and **Railway Hobby's built-in JSON logs** for Node.js.
A nominal five-minute uptime check fits the Owner's preference for a small personal app.
GitHub Actions scheduling is best-effort, and the Owner or an Agent can also encounter downtime when using the app.
Use a dedicated monitoring repository with GitHub issue emails for outages and recoveries.
Verify both emails during the launch drill.
A published status page is optional.
[Upptime workflows](https://upptime.js.org/docs/triggers/) · [GitHub schedule limits](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [GitHub issue email settings](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications)

Healthchecks.io applies a fixed UTC schedule and can report a missed backup while the public app still responds normally.
Railway's structured logs cover first-line diagnosis without forwarding application telemetry.
[Healthchecks.io schedules](https://healthchecks.io/docs/configuring_checks/#cron-schedules) · [Railway logs](https://docs.railway.com/observability/logs)

With a public Upptime repository on standard GitHub-hosted runners and GitHub issue emails, monitoring subscriptions add **$0 per month**.
Railway Hobby is $5 per month including the first $5 of Railway usage.
The project stays near $5 to $6 overall if Railway usage and the existing S3 backup costs fit the hosting estimate.
[GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage) · [Railway Hobby pricing](https://docs.railway.com/pricing/plans) · [Backup decision](https://github.com/jnsklck/task-management-system/issues/26#issuecomment-7621112545)

## External HTTPS monitoring

Point the monitor at the public HTTPS health URL and use a status-code check.
Return a bare `200` when healthy and a bare `503` when unhealthy, with no redirects, authentication, cookies, or private details in the response.
Railway's deployment health check waits for a successful response before activating a deployment.
The external monitor keeps checking after activation and observes public routing, TLS, and the app from outside Railway.
Probe cadence is the time between scheduled requests.
Confirmation, recovery checks, and mail delivery add time before the Owner sees an alert.
[Railway deployment health checks](https://docs.railway.com/deployments/healthchecks) · [Railway public networking](https://docs.railway.com/networking/public-networking)

### HetrixTools Free + Healthchecks.io Hobbyist

HetrixTools checks HTTPS every minute from up to four external locations on Free.
With four locations, the provider retries before declaring a location failed, then confirms an outage when three fail.
Assign the default contact list for offline and online email to the single signup address.
[Probe rules](https://hetrixtools.com/uptime-monitor/) · [Contact lists](https://docs.hetrixtools.com/how-do-contact-lists-work/) · [Offline and online notifications](https://docs.hetrixtools.com/alert-only-after-x-minutes-of-downtime/)

Free includes 15 uptime monitors and 15 server monitors and requires a client-area login every 90 days.
The provider sends warning and inactive-account emails and says logging back in reactivates the account.
Extra monitor capacity is sold on paid plans.
[Pricing](https://hetrixtools.com/pricing/uptime-monitor/) · [Inactivity policy](https://docs.hetrixtools.com/free-accounts-inactivity/)

HetrixTools also documents a native advanced cron heartbeat with a cron expression, time zone, and grace period.
The public instructions show how to configure it but do not state whether the advanced schedule is included in Free.
Keep Healthchecks.io for the backup so one monitoring account or provider incident cannot disable both checks.
[HetrixTools advanced cron](https://docs.hetrixtools.com/advanced-cron-job-monitoring/) · [HetrixTools pricing](https://hetrixtools.com/pricing/uptime-monitor/)

### Better Stack personal free + Healthchecks.io Hobbyist

Better Stack checks external HTTPS status every three minutes and documents outage confirmation from at least three locations.
Incident email can go to the Owner as primary responder.
Its outgoing-email integration can send a resolved event, but its availability on Free is unclear in public docs.
Verify both emails on the actual Free plan.
Status-page subscriber emails are listed from Small Team onward.
[Free monitors and alerts](https://betterstack.com/docs/uptime/monitoring-start/) · [Probe locations](https://betterstack.com/docs/uptime/locations-and-regions/) · [Outgoing incident email](https://betterstack.com/docs/uptime/integrations/integrating-with-better-uptime/outgoing-emails/) · [Status-page notifications](https://betterstack.com/docs/uptime/creating-status-report-and-status-update/)

Better Stack costs $0 for personal projects with no credit card required for uptime.
Uptime docs list 10 monitors and 10 heartbeats.
Pricing summarizes those allowances together, so confirm the dashboard if expanding beyond one of each.
The 60-day guarantee is advertised separately.
The public pricing and terms give no fixed expiry or inactivity interval for personal observability.
[Pricing](https://betterstack.com/pricing#observability) · [Free uptime allowances](https://betterstack.com/docs/uptime/monitoring-start/) · [Terms](https://betterstack.com/terms)

### UptimeRobot Free + Healthchecks.io Hobbyist

UptimeRobot checks HTTPS every five minutes, slower than the target.
Free confirms most failures using retries from the same region and uses a single successful check to recover.
Certificate errors can go straight to Down.
Attach the Owner's account email and enable both Up and Down alerts.
[Confirmation and recovery](https://help.uptimerobot.com/en/articles/11358466-how-to-debug-a-monitor-showing-as-down-in-uptimerobot) · [Email setup](https://help.uptimerobot.com/en/articles/11360953-uptimerobot-personal-notification-channels-setup-guide) · [Up and Down alert options](https://help.uptimerobot.com/en/articles/11360978-understanding-notification-channels-in-uptimerobot)

Free costs $0 without a card for personal and commercial use and includes 50 monitors and three months of probe history.
One-minute probes and native heartbeat monitoring are paid.
Six months without logging in triggers a warning and about two weeks of grace before all monitors are paused.
Logging back in restores the account, and the Owner must resume monitors individually.
[Pricing](https://uptimerobot.com/pricing/) · [Inactivity and recovery](https://help.uptimerobot.com/en/articles/11620927-how-to-delete-your-uptimerobot-account-step-by-step)

### Upptime on GitHub + Healthchecks.io Hobbyist

Upptime can run in a dedicated repository using GitHub Actions for external HTTPS probes, GitHub Issues for incidents, and optional GitHub Pages for a status site.
Standard hosted runners are free in public repositories.
Private repositories use the plan's Actions allowance and may incur charges or stop running when the budget is reached.
Upptime estimates about 3,000 Actions minutes per month with its default workflows.
GitHub also disables scheduled workflows in public repositories after 60 days without repository activity.
[Upptime setup and estimated usage](https://upptime.js.org/docs/get-started/) · [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage) · [Scheduled workflow rules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

The shortest interval for scheduled GitHub Actions is five minutes, and runs can be delayed or dropped when Actions is busy.
Upptime retries a failing or degraded HTTP check twice in the same run, after waits of two and ten seconds.
With the default GitHub-hosted probe, those retries run from the same runner, so they confirm persistence from that runner's network.
Globalping can move the probe to another location, while GitHub Actions still controls the cadence.
[GitHub Actions scheduling](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [Upptime retry source](https://raw.githubusercontent.com/upptime/uptime-monitor/v1.44.0/src/update.ts) · [Globalping configuration](https://upptime.js.org/docs/configuration/#globalping)

Use GitHub's built-in email for watched issue activity to keep the setup on GitHub.
Upptime opens an issue when it detects an outage, then adds a recovery comment and closes the issue when the endpoint returns.
Watch issues on the dedicated repository, enable GitHub email for watched issue updates, and keep short incidents with `skipDeleteIssues: true`.
If the workflow authenticates as the Owner with a personal token, account settings for emails about the Owner's own activity also apply.
Confirm delivery for both workflow-generated events in the test repository.
Upptime's separate email integration requires an SMTP or transactional email service.
A public monitoring repository exposes incident issues and stored health-check history, so use only the status-only URL and public operational metadata.
[GitHub notification settings](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications) · [Upptime incident source](https://raw.githubusercontent.com/upptime/uptime-monitor/v1.44.0/src/update.ts) · [Short incident configuration](https://upptime.js.org/docs/configuration/#skip-delete-issues) · [Email integration](https://upptime.js.org/docs/notifications/#email) · [Incident reports and history](https://upptime.js.org/docs/)

Keep Healthchecks.io for the fixed 03:00 UTC backup cutoff and Railway for application logs.
Upptime's uptime checks do not receive backup success heartbeats, and a custom GitHub Actions check at 03:00 would be subject to the same scheduling delays.
[Upptime workflows](https://upptime.js.org/docs/triggers/) · [Healthchecks.io cron monitoring](https://healthchecks.io/docs/monitoring_cron_jobs/) · [Railway logs](https://docs.railway.com/observability/logs)

### Sentry Developer as a consolidated option

Developer includes one external uptime monitor and one cron monitor at $0, each with a 30-day history.
Sentry can check the public HTTPS path every minute and treats a 2xx response as healthy.
The defaults open an issue after three consecutive failures and resolve it after one success.
The alert builder supports email on both new and resolved issues.
Verify that automatic uptime recovery fires the resolved email on Developer after the trial.
[Monitor pricing](https://docs.sentry.io/pricing/#monitors-pricing) · [Uptime check and thresholds](https://docs.sentry.io/product/monitors-and-alerts/monitors/uptime-monitoring/) · [Resolved issue email trigger](https://www.sentry.help/en/articles/15007504-monitors-alerts-guide-and-faq) · [Retention](https://docs.sentry.io/security-legal-pii/security/data-retention-periods/)

For Sentry Cron, a `0 2 * * *` crontab in UTC with a 60-minute check-in margin gives a 03:00 cutoff for the completion-only heartbeat.
Send only an `ok` check-in after the verified upload and within the scheduled window.
A separate in-progress check-in would introduce a runtime limit timed from that check-in.
Verify first-run activation, the missed check-in threshold and email, and late-ping behavior if evaluating this option.
Using Sentry for both checks makes them depend on one provider and login.
[Cron configuration](https://docs.sentry.io/api/crons/create-a-monitor/) · [Completion-only heartbeat](https://docs.sentry.io/platforms/javascript/guides/node/crons/#heartbeat)

## Backup deadline at 03:00 UTC

The existing decision schedules the Railway backup at 02:00 UTC every day.
Send an empty HTTPS success POST only after the dump is encrypted and S3 Frankfurt acknowledges the upload with the expected SHA-256 checksum.
An existing object key alone does not establish success.
If the upload succeeds but the heartbeat remains unconfirmed, check the backup and heartbeat independently before attempting another upload.
Restore testing is the separate evidence that the copy can be decrypted and restored.
[Backup decision](https://github.com/jnsklck/task-management-system/issues/26#issuecomment-7621112545) · [Railway cron jobs](https://docs.railway.com/cron-jobs) · [Healthchecks.io ping API](https://healthchecks.io/docs/http_api/)

- **Use the fixed schedule.**
  Set Healthchecks.io to Cron `0 2 * * *`, time zone `UTC`, and 60 minutes of grace.
  The provider takes the next cron occurrence after the last in-window success and adds grace, so yesterday's success at 02:05 or 02:55 gives the same 03:00 cutoff today.
  Better Stack's native heartbeat uses elapsed time from the previous ping plus grace, so yesterday's completion time moves today's alert time.
  Its server time zone handles daylight saving changes for locally scheduled jobs.
  UptimeRobot's native heartbeat is on paid plans.
  [Healthchecks.io cron configuration](https://healthchecks.io/docs/configuring_checks/#cron-schedules) · [Healthchecks scheduling code](https://github.com/healthchecks/healthchecks/blob/master/hc/api/models.py#L278-L324) · [Better Stack heartbeat behavior](https://betterstack.com/docs/uptime/cron-and-heartbeat-monitor/) · [Better Stack heartbeat fields](https://betterstack.com/docs/uptime/api/create-a-hearbeat/) · [UptimeRobot pricing](https://uptimerobot.com/pricing/)
- **Restrict which run can report success.**
  Only send the production heartbeat for the current UTC day's scheduled run within the 02:00 to 03:00 window, ending before 03:00.
  Keep the scheduled UTC date with the attempt, including across retries, and give drill runs, manual restores, and prior-day reruns no production ping URL.
  An out-of-window ping can satisfy the check or change which cron occurrence it waits for.
  Configure Healthchecks.io to accept only POST for this check, so a link preview or browser visit cannot accidentally mark it successful.
  Use short, bounded retries within the window and leave time for network delivery.
  Check for a success response body of `OK` on the per-check URL because HTTP 200 can also carry a rate-limit or unknown-check response.
  [Healthchecks scheduling code](https://github.com/healthchecks/healthchecks/blob/master/hc/api/models.py#L278-L324) · [Allowed methods](https://healthchecks.io/docs/api/#create-a-check) · [Pinging API](https://healthchecks.io/docs/http_api/#send-a-success-signal-using-uuid)
- **Arm the check before relying on it.**
  A new Healthchecks.io check waits for its first ping, so commission it with a verified run and check that the dashboard shows the next expected time.
  Leave `/start` out of this check, because it introduces a runtime timer based on the time the start signal arrives.
  Leave `/fail` out if the job is still eligible for an in-window retry and the requirement is a missed-deadline email.
  A persistent miss produces one down transition until a valid success restores it.
  Enable optional daily email reminders if the Owner wants reminders during a multi-day outage.
  [Check states](https://healthchecks.io/docs/) · [Grace and start signals](https://healthchecks.io/docs/configuring_checks/) · [Repeated notifications](https://healthchecks.io/docs/configuring_notifications/#repeated-notifications)
- **Measure the deadline and delivery separately.**
  03:00 UTC is the cutoff for the provider to have recorded the success ping.
  The hosted alert worker and email delivery add latency.
  The public source handles due checks asynchronously and a success can update check state before a down transition is processed.
  Suppress retries after the cutoff, leave network headroom before it, and record a late backup as late without sending a success that could suppress the missing-backup email.
  A later in-window run can resolve the incident.
  If the Owner requires a separate alert for every missed UTC date or exact deadline accounting even for an in-flight ping crossing 03:00, use a separately scheduled evaluator that reads provider receipt timestamps for that date.
  The basic heartbeat gives incident transitions and reminders.
  [Computed status](https://github.com/healthchecks/healthchecks/blob/master/hc/api/models.py#L315-L355) · [Ping handling](https://github.com/healthchecks/healthchecks/blob/master/hc/api/models.py#L479-L501) · [Alert worker](https://github.com/healthchecks/healthchecks/blob/master/hc/api/management/commands/sendalerts.py) · [Ping history API](https://healthchecks.io/docs/api/#list-checks-logged-pings)

Healthchecks.io Hobbyist costs $0 for up to 20 checks and retains the most recent 100 pings per check.
The check cap prevents creating additional checks and older pings roll out of history.
Use one email integration with no SMS or call credits.
After a year without logged-in activity, Healthchecks.io sends notice and gives 30 days to log in before closing the account.
Routine job pings do not reset that account timer.
[Pricing](https://healthchecks.io/pricing/) · [Check caps](https://healthchecks.io/docs/projects_teams/#check-limits) · [Email notifications](https://healthchecks.io/docs/configuring_notifications/) · [Inactivity policy](https://healthchecks.io/docs/faq/)

## Node.js logs and error reporting

Keep the application log schema independent of the provider.
Emit one compact JSON object per line to stdout with a stable event name, severity, environment, release, and technical outcome where useful.
Include only an allowlisted error type or code and a sanitized stack where it helps diagnosis.
The backup service should use the same privacy rules for its own stdout.
[Railway structured logs](https://docs.railway.com/observability/logs#structured-logs) · [Sentry Node.js data scrubbing](https://docs.sentry.io/platforms/javascript/guides/node/data-management/sensitive-data/)

### Railway Hobby logs

Railway captures stdout and stderr immediately, parses single-line JSON, and retains logs for seven days.
The documented throughput limit is 500 lines per second per replica.
Errors remain queryable log records.
Railway's CPU and memory threshold alerts require Pro, and the Hobby log workflow provides no grouped application-exception email.
[Ingestion and retention](https://docs.railway.com/observability/logs) · [Railway alerts](https://docs.railway.com/observability)

Retrieve retained records with `railway logs --json`.
A later host can collect the same stdout format, and continuous off-platform forwarding needs a forwarder or SDK.
[Export through the CLI](https://docs.railway.com/cli/logs) · [Forwarding options](https://docs.railway.com/observability/logs#log-retention)

### Better Stack personal free Logs and Errors

Better Stack includes 3 GB of logs per month with three days' retention and up to 100,000 exceptions per month.
The pricing page lists 90 days' retention for its Error tracking product, so verify that setting in the Free Errors application.
The log endpoint returns 402 when the free quota or spending limit is reached.
The pricing page quotes regional rates for additional ingestion and exceptions.
Confirm Free's exact exception-quota behavior before sending production errors.
[Pricing](https://betterstack.com/pricing#observability) · [Log quota response](https://betterstack.com/docs/logs/ingesting-data/http/logs/)

Ship only allowlisted JSON via the Pino transport or HTTP with a source token.
Use a Sentry-compatible SDK configured to Better Stack for grouped exceptions.
Pricing advertises email and Slack, and chart docs explain email for threshold alerts.
Verify Free chart and exception alert availability and limits before relying on them.
[Pino transport](https://betterstack.com/docs/logs/javascript/pino/) · [Error SDK](https://betterstack.com/docs/errors/collecting-errors/sentry-sdk/) · [Dashboard alerts](https://betterstack.com/docs/logs/dashboards/alerts/)

SQL queries and the Errors API can retrieve available history.
Keep stdout and SDK setup portable, since dashboards and alert rules would need recreation.
[SQL Query API](https://betterstack.com/docs/logs/api/query/) · [Errors API](https://betterstack.com/docs/errors/api/errors/list/)

### Sentry Developer

Developer includes one member, 5,000 error events per month, and 5 GB of structured logs per month.
Both errors and logs have 30-day retention.
Sentry rejects events beyond the available quota, and additional usage requires a paid budget.
Test on Developer after the initial 14-day Business trial.
[Pricing](https://sentry.io/pricing/) · [Quotas](https://docs.sentry.io/pricing/quotas/) · [Trial terms](https://docs.sentry.io/pricing/#free-trial) · [Retention](https://docs.sentry.io/security-legal-pii/security/data-retention-periods/)

Initialize the Node.js SDK early and enable issue email to the Owner for new or recurring errors.
Start with error events and keep structured logs on stdout.
Sentry's opt-in structured logs can also accept a logger integration.
Developer includes issue email and has no third-party alert integrations or anomaly detection.
The public pricing page gives no numeric cap for issue email rules.
Verify any log-alert rule on Developer if used.
[Node.js SDK](https://docs.sentry.io/platforms/javascript/guides/node/) · [Node.js log options](https://docs.sentry.io/platforms/javascript/guides/node/logs/) · [Alert rules](https://docs.sentry.io/product/monitors-and-alerts/alerts/create-alerts/) · [Plan features](https://sentry.io/pricing/)

Raw retained error events are available through the API.
Explore CSV export is Business and Enterprise only, so keep ordinary logs portable through stdout.
[Raw error export](https://www.sentry.help/en/articles/13964200-can-i-export-the-raw-data-of-my-error-events) · [Explore CSV limits](https://www.sentry.help/en/articles/13964237-can-i-export-data-from-sentry-as-csv)

## Data sent to providers

- **Uptime provider.**
  The provider receives the target URL, public network and timing information, HTTP status, and the Owner's notification email.
  Vendors can inspect response data and some retain failure response bodies or diagnostics.
  Use an empty status-only response for health and error paths, omit query strings and credentials, and keep any monitor report private.
  [HetrixTools uptime diagnostics](https://docs.hetrixtools.com/debugging-the-issues-that-caused-your-downtime/) · [HetrixTools privacy](https://hetrixtools.com/privacy-policy/) · [Better Stack incident detail](https://betterstack.com/docs/uptime/working-with-incidents/) · [UptimeRobot probe behavior](https://help.uptimerobot.com/en/articles/11358466-how-to-debug-a-monitor-showing-as-down-in-uptimerobot)
- **Healthchecks.io.**
  The service receives the check identity, receipt time, source address, and HTTP client metadata, and it can store bodies if they are sent.
  Use an empty request, a generic check name, and a per-check secret URL stored in the Railway backup service's sealed variables.
  Keep the URL out of output, shell tracing, and commit history.
  Keep the backup archives, S3 keys and credentials, database details, and encryption material out of heartbeat requests.
  [Healthchecks.io ping history fields](https://healthchecks.io/docs/api/#list-checks-logged-pings) · [Healthchecks.io privacy](https://healthchecks.io/privacy/) · [Railway sealed variables](https://docs.railway.com/variables#sealed-variables)
- **Railway and optional telemetry.**
  Railway receives what the app writes to stdout and stderr.
  An external log transport or error SDK would also receive the enabled logs, error stack and metadata.
  Keep request bodies, raw URLs and query strings, cookies, authorization headers, SQL parameters, Action and Project contents, uploaded data, and secrets out of telemetry at the source.
  For Sentry or a compatible SDK, keep `sendDefaultPii` off and use `beforeSend` to enforce an allowlist and sanitize messages, stack context, and breadcrumbs before sending.
  Leave tracing, replay, and automatic logging integrations off unless the Owner needs them and their output has been checked.
  If Sentry Logs is enabled, apply the allowlist there with `beforeSendLog` as well.
  Store ingest credentials in service variables and omit them from telemetry.
  [Railway log capture](https://docs.railway.com/observability/logs) · [Sentry client-side filtering](https://docs.sentry.io/platforms/javascript/guides/node/data-management/sensitive-data/) · [Sentry log filtering](https://docs.sentry.io/platforms/javascript/guides/node/logs/#filter-logs) · [Better Stack SDK setup](https://betterstack.com/docs/errors/collecting-errors/sentry-sdk/)

## Live checks before adoption

1. Use a disposable public HTTPS target returning `200`, then one brief `503` and one sustained `503`, then restore `200`.
   Verify Upptime opens a GitHub issue on a confirmed outage, adds a recovery comment and closes it when the endpoint returns, and GitHub emails the Owner about both events.
   Compare the probe, incident and inbox times, and make sure short incidents remain in the repository.
2. With a disposable Healthchecks.io Cron check, first verify that an unarmed check stays New and that commissioning arms the next slot.
   On shortened test schedules, simulate an early and a late prior success within two windows, and omit success in the next window for each.
   Both must go Down at the same scheduled cutoff.
   Repeat one complete cycle with the real 02:00 and 03:00 UTC settings before relying on it.
3. Use synthetic backup data to exercise a skipped start, failed dump, failed encryption, rejected checksum, existing object key, timeout during upload or heartbeat, and a successful same-day retry before the cutoff.
   Verify that only checksum-validated completion produces a heartbeat.
   Test a late completion, a retry crossing 03:00, a previous-day job running the next morning, and a manual run using the test monitor.
   Confirm that the production deadline would stay missed, that the next valid day's run recovers the check, and that reminders behave as expected across consecutive misses.
4. Inspect the captured health response, ping history, Railway logs, and any enabled third-party error event using synthetic credentials and request data.
   Confirm the stored payloads exclude those values, the intended account has no spend enabled, and any error email reaches the Owner.
   Retrieve one retained JSON log record and one sanitized error event if external error tracking is enabled.
