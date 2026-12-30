---
title: Agentic systems
created: 2025-02-04
modified: 2026-12-30
tags:
  - knowledge
  - ember
---

A natural evolution of [[generative-ai|generative AI]], where several models with pre-defined roles and prompts interoperate together cohesively as a team. There's usually a focus on autonomy and a broadly-defined "free reign" of control by agents.

Frameworks like [LangChain](https://langchain.com) (+ [LangGraph](https://langchain.com/langgraph)), [AutoGen](https://microsoft.github.io/autogen/stable/), and [AutoGPT](https://agpt.co/) make implementing these systems much easier, with there generally the ability to create different agents with pre-defined models and prompts, create and assign tools for agents to use, and define the appropriate flow of the system with agents linked to each other.

> [!todo] Sources to evaluate
>
> - [Harness engineering for coding agent users](https://martinfowler.com/articles/harness-engineering.html)
> - [The Anatomy of an Agent Harness](https://www.langchain.com/blog/the-anatomy-of-an-agent-harness)
> - [What even is the harness in AI?](https://www.redhat.com/en/blog/what-even-harness-ai)

In more modern contexts, harnesses refer to a broadly-defined group of tools, code, and frameworks that wrap around large language models to steer and guide their execution. Especially with the launch of [OpenClaw](https://openclaw.ai/) and the many harnesses that have since appeared, these harnesses power LLMs with additional capabilities — particularly in tool, memory, and token management.

Some agentic systems are focused on general-purpose execution — like [Hermes Agent](https://hermes-agent.nousresearch.com/) — while others, powered by harnesses specifically built for a conversational development style, are focused on software development and programming — like [Claude Code](https://claude.com/product/claude-code), [OpenCode](https://opencode.ai/), and [Codex](https://openai.com/codex/).

I'm currently testing out agentic systems with one of my side projects; check out [[pip|Pip]]!

# My thoughts

I can't help but feel a bit conflicted when using agentic systems. I recently[^1] started using the frontier harnesses and really understand the appeal of them. But somewhere, at the back of my mind, I find myself feeling pretty conflicted on their usage — in particular, from the lens of _my own_ usage in the short sprint of time I had.

When I started, I began cautious: heavily sandboxing the systems so that they wouldn't access any more than they were explicitly told to do so. But the longer they kept working, the more I was surprised at their capability to comprehend instructions and, most importantly, intent. I began widening the scope of the projects these systems were allowed to interact with, eventually even letting them touch aspects of [[homelabbing|Nusantara]] that I otherwise wouldn't have trusted to other people.

I asked the Dialectic endpoint of my self-hosted [Honcho](https://honcho.dev) instance[^2] about how cautious I was in interacting with agentic systems as a whole; its reply:

> `arashnrim` seems **cautious but not opposed to using agentic systems**. They're willing to delegate work, use parallel agents, and set things up so agents can continue a project. But they place clear boundaries around that autonomy: agent-provided history is evidence, not authority; planned actions may be reviewed before approval; and consequential or potentially destructive work is handled with explicit scope, planning, and validation.
>
> So the best short read is: **comfortable delegating within guardrails, cautious about trust, permissions, and side effects—not blindly hands-off.**

In particular, two of my major concerns with using agentic systems that clearly know what they're doing is the eventual erosion of oversight, and the changing of your own mindset when it comes to approaching work.

## Erosion of oversight

As I gave systems like Claude Code and Codex more control over more projects that I owned, it got increasingly easier to provide an instruction for something you aren't skilled enough to verify. My process of interacting with these systems is generally rooted in the idea of verifiability and recoverability — that is, the work produced by the agentic system can be checked and confirmed to be working by me, and that any catastrophic mistake can be isolated and returned back to a decently recoverable point.

An issue I faced — or maybe got too carried away with — was the prodding of these systems to test what they could do. One example of this is the consolidation of common design tokens across my website, blog, digital garden, and guestbook into a common repository, now located at [`arashnrim/design`](https://github.com/arashnrim/design). While I'd like to say I kinda understood what I was agreeing to when I collaborated with these agentic systems to produce it, I might still have to take a while to trace the links between how the consumer repos tap into this one to access the common design styles.

Additionally, as my workflows get more complicated — particularly by encouraging these systems to use sub-sessions and parallel subagents, it became harder to directly observe the line of thinking with these models. Granted, I probably wasn't going to get much using Claude Code on the desktop app compared to the verbose output you might get using the `claude` CLI, but there were instances where I wished I got to see more output from the system in the form of intermediary steps as it was performing work for the tasks it was assigned. Even explicit instructions to be more verbose in the prompt might not necessarily guarantee intermediary updates from the agentic system.

## Changing of personal mindset

I found that I wasn't prompted much to manually review commands that an agentic system wants to do ahead of time, so I can't say I was affected by [[approval-fatigue|approval fatigue]], but the general stability and how smooth sailing it was to instruct a capable frontier model like Anthropic's Claude Opus 5.6 eventually began shaping some of the mindsets I initially had about developing — and of which most came about as guards to poor programming practices.

With such capable systems, it became easier to "take a model's word for it" and trust the output it produces. After all, if a system abides by your instructions, even understanding and completing the task to the spirit of the task and not merely the words, what are the chances that something catastrophically bad would happen?

From here then begins this cycle of slight carelessness — the slipping of certain issues that otherwise would've been caught had I adopted a more tougher, scrutinising posture that I did at the start of using these agentic systems. When the chances of mistakes are low, the level of trust establishes a certain sense of _laissez faire_ between you and the model, potentially contributing to a greater likelihood of overlooking errors when they do happen.

### Loss of experience

You know that feeling when someone spoils a movie or a show for you ahead of time, and you feel this weird, inexplicable rage at them for ruining something? It turns out that that _something_ could be experience, and this is what I liken AI-assisted development to, at least for personal projects.

It can feel liberating to let agentic systems loose on your existing codebases and projects, but I suppose there is also a certain regret in letting them implement the very things you thought about and not being able to directly immediately say if their implementation is good or bad, because you simply aren't familiar with them. Perhaps I'm being too emotional over source code, but there is a certain sense of loss when another system writes code for you in a codebase you own — the same loss of experience as being spoiled.

In my experience, the "why didn't I think of that?" can be constructive, but the "I wish I thought of that" is a manifestation of this guilt — that you kinda got spoiled from the experience of learning and enjoying to solve it yourself as a person with the skills needed for the job. They sound similar, but I'd argue there's a distinction!

[^1]: Around late December 2026; at first through a friend's shared link that gave me a week of Claude Pro, to which I subscribed to along with ChatGPT Plus to test both out for a month. 💸

[^2]: Honcho is an open-source memory framework for agentic systems, allowing them to engage with long-term memory through reasoning over past conversations.
