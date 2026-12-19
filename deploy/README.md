# Tencent deployment

DNS cutover and valid public HTTPS were verified on 2026-11-14 for both
`jingxugu.com` and `www.jingxugu.com`. Both Cloudflare authoritative nameservers
return `152.136.229.112` for the apex A record and no apex AAAA record.
Public pages, scripts, fonts, PDFs, video byte ranges, and ChargeMeal HTTPS
were checked successfully after the cutover.

The website is served by `personal-site-web` (`nginx:1.28-alpine`) on the
`tencent` SSH host. Its files are under `/opt/personal-site/releases/` with
`/opt/personal-site/current` selecting the active release. Port `18080` is
bound only to `127.0.0.1` for verification over SSH.

The existing `chargemeal-https-1` Caddy gateway handles public ports 80/443.
It shares `chargemeal_default` with the static container and proxies
`jingxugu.com` and `www.jingxugu.com` to `personal-site-web:80`.
ChargeMeal's existing routes remain in place.

## Publish an update

Use Node.js 20+ and Python 3 on the publishing machine. The script builds
a fresh temporary output directory and only packages the rendered site.
After previewing the site locally, run from the repository root:

```sh
python3 deploy/deploy.py tencent
```

This uploads only public site files, creates a new release, checks Nginx's
configuration, and switches `current`. It does not modify DNS or the gateway.
Git metadata, deployment notes and scripts are excluded from the site archive.
The gateway does not need to restart when static content changes.

## DNS cutover

In Cloudflare, use DNS-only records for direct access to Tencent:

| Type | Name | Target |
| --- | --- | --- |
| A | `@` | `152.136.229.112` |
| CNAME | `www` | `jingxugu.com` |

Replace the old GitHub A records and remove any GitHub AAAA records for these
names. Do not modify the `blog`, `chargemeal`, mail or other unrelated records.
Caddy obtains and renews public TLS certificates once DNS points to the host.
The migration is not complete until DNS and valid HTTPS are verified.

## Gateway configuration

`Caddyfile.fragment` contains this site's block. The currently mounted gateway
configuration is `/opt/chargemeal/releases/20261008-204634/deploy/Caddyfile`.
Before changing it, inspect the live container mounts and back up the current
configuration. Validate the combined Caddy configuration before reloading.
If ChargeMeal's deployment replaces its Caddyfile or network, preserve this
site's block and shared-network connectivity as well.

## Dependencies

Fonts, Bootstrap Icons 1.5.0, Swup 4.10.0, and MathJax are self-hosted.
`static/vendor/sources.json` records the downloaded sources and hashes;
adjacent license files preserve upstream notices.
Nginx revalidates HTML and stable document URLs (including the CV). Assets
with a 16-digit hexadecimal content fingerprint are immutable for one year.
Video URLs are cached for one hour. Markdown, YAML, source fonts and the original
portrait are not included. GitHub Pages manages its own HTTP cache headers.

## Roll back static files

Over SSH, inspect `/opt/personal-site/releases/` and select the previous release:

```sh
cd /opt/personal-site
ln -s releases/PREVIOUS_RELEASE current.next
mv -Tf current.next current
```

The web container mounts the parent directory, so changing the symlink takes
effect without restarting the container. Verify the result before continuing.
