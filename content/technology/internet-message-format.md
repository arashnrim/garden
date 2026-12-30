---
title: RFC 5322 (Internet Message Format)
created: 2026-12-30
tags:
  - spark
---

> One of the first things I learned when I got into web development almost 20 years ago: trying to fully validate an email address (against the full RFC standard) with regex is a fool's errand.
>
> [@tacowagon on Threads](https://www.threads.com/share/GRtG_SkOE)

I saw a meme thread[^1] about someone writing an email regex parser that's super convoluted, only for it to not work as expected. That got me thinking about the protocol behind emails, and what constitutes an email. Cue [RFC 5322](RFC 5322: Internet Message Format) walking into the room, aptly calling itself the Internet Message Format.

> [!todo] Sources to evaluate
>
> - [RFC 5322: Internet Message Format](https://www.rfc-editor.org/info/rfc5322/)

# What makes an email?

[^1]: Took me another look to realise the picture itself is [[generative-ai|AI-generated]], which means there's no convoluted, nonsensical regex for me to tear down and analyse. :(
