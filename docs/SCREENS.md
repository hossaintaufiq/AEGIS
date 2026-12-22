# Screens checklist

[x] exists, works, and was verified in a browser. Every data view must also have loading, empty, error and no-permission states.

## Auth and system
- [ ] /login (email+password, show/hide, SSO simulated, forgot, demo accounts panel, errors)
- [ ] /mfa (any six digits pass, stated on page)
- [ ] /forgot-password
- [ ] /session-expired, /denied (cross-tenant, wrong role)
- [ ] 404

## Client portal `/t/[tenantSlug]`
- [x] overview
- [x] incidents (search, filters, sort, saved views, bulk assign, pagination, URL state)
- [x] incidents/[id] (narrative w/ evidence links, timeline, hypotheses, graph, agent activity, actions, comments, related, false positive, export)
- [x] approvals (queue, two-person, history)
- [x] agents (network graph, roster) and agents/[id]
- [x] ask (scripted, citations)
- [x] events (explorer, histogram, JSON drawer, masking)
- [x] threat-intel
- [x] vulnerabilities and vulnerabilities/[id]
- [x] assets and assets/[id] (graph)
- [x] integrations, integrations/[id], integrations/new (4 wizards)
- [x] policies (matrix, simulator, history, kill switch + banner)
- [x] reports (preview, print, CSV)
- [x] audit (filters, export, drawer, immutable)
- [x] team (invite, roles, MFA, deactivate)
- [x] settings (org, notifications, API keys, webhooks, retention, residency, SSO, plan/usage)
- [x] simulation (lab)
- [x] onboarding checklist

## Super Admin portal `/admin`
- [x] overview
- [x] clients, clients/[id], clients/new (wizard)
- [x] agents (fleet ops)
- [x] usage
- [x] billing
- [x] health
- [x] templates
- [x] isolation
- [x] audit
- [x] team
- [x] settings
- [ ] support access banner / session flow

## Cross-cutting
- [ ] command palette (Ctrl/Cmd+K), notifications, breadcrumbs, user menu
- [ ] dark and light themes
- [ ] guided demo (Ctrl/Cmd+Shift+D), role/tenant switcher, full reset
- [x] demo-environment label visible in both portals and on login
