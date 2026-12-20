---
created: 2026-12-06
tags:
  - spark
title: Decision models
---

Decision models refer to a class of AI models designed explicitly for fast and structured decisions, often for consumption by other software. This is not to be confused with concepts from the wider umbrella field of artificial intelligence, which includes ideas like decision networks and classification models.

I've seen decision models being described as "AI-powered if statements" and, while theoretically working similarly to that, they function rather differently and more complexly that that description gives it credit for.

Namely, the rise of decision models today can be traced to [TypeSafe AI](https://typesafe.ai/) with their release of Jev, a [System One model](https://docs.typesafe.ai/concepts/system-one) that evaluates states given to it and returns typed answers and probabilities. From their marketing, TypeSafe explains that Jev is centred around a concept known as Reinforcement Learning for Calibrated Decisions (RLCD), a departure from the conventional Reinforcement Learning from Human Feedback (RLHF) utilised by [[large-language-models|large language models]].
