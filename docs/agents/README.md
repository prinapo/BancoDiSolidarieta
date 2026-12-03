# Agenti di sviluppo

Gli agenti OpenCode sono in `.opencode/agents/`:

| File | Ruolo |
|---|---|
| `project-manager.md` | Backlog, task packet, dipendenze, acceptance |
| `architect.md` | Architettura, modello dati, API, ADR |
| `backend-directus.md` | Collezioni, permessi, estensione `banco-api` |
| `frontend-quasar.md` | Pagine, componenti, store, use case |
| `qa-engineer.md` | Unit, integration, E2E, permessi |
| `security-privacy.md` | GDPR, link pubblico, file, segreti |
| `devops-release.md` | Docker, nginx, CI, backup, release |
| `data-migration.md` | Import Excel, validazione, cutover |

## Flusso

1. Il Project Manager scrive un task packet.
2. L'agente assegnato apre un branch e implementa.
3. QA e Security verificano.
4. L'Architect rivede le scelte critiche.
5. Il Project Manager accetta i criteri.
6. L'umano approva il go-live e il deploy in produzione.

## Regole

- Leggere `AGENTS.md` e `docs/plan.md`.
- Non accedere alla produzione.
- Non usare dati reali.
- Non inserire segreti.
- Branch + PR, mai commit diretti su `main`.
