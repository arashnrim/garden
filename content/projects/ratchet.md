---
created: 2026-10-03
tags:
  - spark
title: Ratchet
---

Currently an exploratory project, Ratchet is a Telegram bot I'm making to help assist in day-to-day mechanic work as part of my assigned vocational work in [national service](https://www.ns.gov.sg/web/about-us). Because of immediate and critical security and privacy constraints dealing with sensitive information, there isn't much development work going on. As a whole, though, the project is being developed with these in mind:

- Keeping data on-device and local end-to-end — everything is constrained to the devices I own, and nothing is stored or processed anywhere else but here.
- Full information is never retrieved — even if I wanted to, restricted documents are isolated to specific environments (and for good reason!).
- Access is only granted on a manual basis — meaning every username allowed to interact with the bot is currently someone I know is also authorised.

The scope of the project has widened significantly, but the goals above are still paramount. So far, Ratchet is now an encompassing system that includes:

- An Obsidian vault that gets updated with day-to-day information that might be helpful to track (e.g. last readings, locations)
- The main Telegram bot, which is primarily used as a read-only interface for the data in the Obsidian vault
- An API server that bridges the Obsidian vault with the SQLite server through which the data is stored

# Devlog

**11 December 2026**

I'm actually learning a lot about monorepos! I'm quite impressed at how pnpm approaches it, and it makes the linking between the different subpackages pretty seamless — `apps/bot` can talk to and interact with code in `packages/database` with the import `@ratchet/database`, and I think that's a pretty decent implementation of things.

**10 December 2026**

A lot has happened since the last devlog update, but I'll try to compartmentalise and explain:

- The big idea of the project has shifted — what was once just another Telegram bot powered by grammY is now a (planned) monorepo that has the bot code, API code, Python-based parser, and shared packages all in one repository. I'm still learning the ropes of monorepos and implementing it with pnpm, but it seems to be going well! The current project structure looks a bit like:

```tree
ratchet/
│
├── apps/
│   ├── bot/
│   │   ├── src/
│   │   │   ├── commands/
│   │   │   ├── handlers/
│   │   │   ├── services/
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── api/
│       ├── src/
│       │   ├── routes/
│       │   ├── middleware/
│       │   ├── services/
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
│
├── packages/
│   ├── database/
│   │   ├── src/
│   │   │   ├── schema/
│   │   │   ├── queries/
│   │   │   ├── migrations/
│   │   │   └── index.ts
│   │   ├── drizzle.config.ts
│   │   └── package.json
│   │
│   └── shared/
│       ├── src/
│       │   ├── types/
│       │   └── constants/
│       └── package.json
│
├── parser/
│   ├── src/
│   ├── requirements.txt
│   └── ...
│
├── data/
│   └── tasks.json
│
├── docker-compose.yml
├── pnpm-workspace.yaml
├── package.json
├── pnpm-lock.yaml
├── tsconfig.base.json
└── README.md
```

**13 November 2026**

- We're currently using some form of fuzzy pattern matching to try to find the best-matching results based on what the user has inputted, but it's been okay at best; most of the time, Ratchet presents wrong information that doesn't have anything to do with what the user has tried searching for.
  - I'm currently looking at [System One models](https://typesafe.ai/blog/introducing-system-one-models-and-jev) — and particularly open-weight ones — to see if they can help to filter down a user's queries to match better with prospective results. I'm trying to make a prototype to figure out if this is something we can work with!

**3 October 2026**

- The bot is now quickly becoming a lesson in "don't solve problems just because you can", because the bot hasn't really been used as I thought it would be; what a valuable lesson!
  - It's quite interesting to see how the bot fails when you suddenly can't access your phone with your hands, and so I'm thinking of pivoting the bot to include tips and tricks that I've picked up across my time here to (hopefully, possibly, probably) pass on to future batches if it might help.
