---
area: saucelabs
description: Sauce Labs test jobs, builds, real devices and device sessions, tunnels, platforms, app storage metadata and teams
---

# Sauce Labs (`saucelabs`)

Test jobs, builds, real devices and tunnels on Sauce Labs.

```bash
toil saucelabs job list --limit 5 --select 'jobs[].{id: id, name: name, passed: passed, browser: browser}'
toil saucelabs build list --select 'builds[].{id: id, name: name, status: status, failed: jobs.failed}'
toil saucelabs device status --state available --select 'devices[].descriptor'
```

- Jobs on browsers and emulators are `job`. Jobs on real devices are `rdc-job`, and `build list --source rdc` has their builds.
- To see why a build failed: `build jobs <build-id> --failed`, then `job get <job-id>`.
- `job assets` lists a job's logs, videos and screenshots by name. It doesn't download them.

## What it can do

Reading, always allowed:

- `platform`: list
- `appium-version`: list
- `user`: list
- `job`: list, get, assets, build
- `rdc-job`: list, get
- `build`: list, get, jobs
- `device`: list, get, status
- `session`: list, get, installations, tests, network-profiles
- `tunnel`: list, get, jobs
- `storage`: files, groups
- `team`: list, get, members
- `status`, `concurrency`

Changing, when the connection's `writes` is on:

- `job`: update, stop, delete
- `rdc-job`: update, stop, delete
- `session`: create, delete, open-url, shell, install-app, launch-app, uninstall-app, settings, start-test, end-test, network, appium
- `tunnel`: stop

| Open | For |
|------|-----|
| `saucelabs/reference.md` | Credential, settings, and every command with its flags and what it returns |
