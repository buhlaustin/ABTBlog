---
title: "Post-Quantum Crypto for a WebRTC App: What to Check This Week"
seoTitle: "Post-Quantum Crypto for WebRTC Apps: A Practical Checklist"
slug: post-quantum-webrtc-app-checklist
date: 2026-12-15
description: "The NSA and big platforms want everyone on post-quantum crypto. For a WebRTC app, the first week is a short inventory: TLS, DTLS and signing keys."
author: Austin Buhl
tags:
  - webrtc
  - security
  - post-quantum
  - edtech
categories:
  - "Software Engineering"
  - "EdTech"
---

Early this month the NSA told operators of national security systems to move to post-quantum cryptography immediately. Within a day, Amazon, Anthropic, Apple, Cloudflare, Google, Meta, Microsoft, OpenAI and Oracle put out a joint statement asking everyone else to [accelerate the migration as soon as possible](https://openai.com/index/joint-statement-post-quantum-cryptography/). The [NSA's announcement](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-national-security-systems/) also mentions "recent discoveries" that affect some cryptographic systems in use today. It doesn't say what they are.

There are two lazy reactions available. One is "everything is broken." The other is "that's a government problem." I build a WebRTC product, so this landed in my lane, and I think both are wrong for the same reason. For a real-time video app, the useful response is a short inventory you can finish in an afternoon.

## What we know and what we don't

Mozilla [wrote up its reading](https://blog.mozilla.org/en/mozilla/post-quantum-transition/) of the news on December 3. The nature of the discoveries wasn't disclosed to them either, but they understand there's been a substantial advance in classical cryptanalysis of at least one widely deployed public-key system. They also quote a joint statement from US agencies saying the advances "do not present an immediate and widespread threat," and Mozilla's team assumes the practical risk is an "immediate but narrow threat" to high-value targets.

I'm not going to guess past that. What I can say is that the response everyone is asking for is not new. NIST finalized ML-KEM, the key exchange algorithm at the center of this, as [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) in August 2024. The work was already on the calendar. The news just moved the date up.

It helps to split the problem in two, because the two halves are in very different shape.

The first half is confidentiality. An attacker records encrypted traffic today and decrypts it later. That's called harvest now, decrypt later, and the fix is a hybrid key exchange that pairs a classical algorithm with ML-KEM. In practice that's usually X25519MLKEM768. It's shipping now.

The second half is authentication: signatures and certificates. Mozilla says plainly that there are no publicly trusted post-quantum certificate authorities yet. You can't fix that half by flipping a setting. All you can do is stay ready to change.

## Hop 1: the browser to your servers

Your web app, your API and your signaling server all sit behind some TLS termination, and that's the easiest hop to check.

If you serve through CloudFront, AWS says [viewer-side hybrid post-quantum key exchange is on by default](https://repost.aws/articles/ARJ3iCplHXR4KilpS-es9pxA/enable-post-quantum-tls-on-linux-and-windows-ec2-instances), with support for the CloudFront-to-origin leg listed as coming soon.

If you terminate on an Application Load Balancer, read the fine print. AWS's [security policy docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/describe-ssl-policies.html) say the console defaults a new HTTPS listener to a post-quantum policy, `ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09`. If you create the listener from the CLI, CloudFormation or the CDK, which is how most teams that deploy from CI do it, the default is `ELBSecurityPolicy-2016-08`, an older classical policy. Same service, different default depending on how you made the listener. The post-quantum policies also only apply to TLS 1.3 connections, so a TLS 1.2 client falls back to classical key exchange.

The check takes a minute. ALB connection logs have a `tls_keyexchange` field. If you see `X25519MLKEM768` your browsers are already negotiating the hybrid exchange. If you see `x25519`, they aren't.

If you can't move to TLS 1.3 yet, Mozilla's interim advice is to enable P-384 for key exchange, which even TLS 1.2 servers can do. It isn't post-quantum, but it's a better stopgap than X25519 or P-256.

## Hop 2: the media itself

This is the part that's specific to WebRTC. Your audio and video aren't protected by the TLS connection to your website. They're protected by DTLS-SRTP, and the keys come out of a DTLS handshake between the browser and whatever terminates the media. That might be the other peer, or it might be a media server.

[Philipp Hancke's webrtcHacks post](https://webrtchacks.com/post-quantum-cryptography-webrtc/) is the best walkthrough I've found, and I'd read it before touching anything. The short version is that the hybrid key exchange only exists in DTLS 1.3, so the first question is which DTLS version your calls are using. Open `chrome://webrtc-internals` during a call and look for `tlsVersion` in the transport stats. `FEFC` means DTLS 1.3. `FEFD` means DTLS 1.2, and you have to fix that first.

According to the same post, the browsers are mostly ahead of the servers. Chrome and Firefox can offer the hybrid exchange, Safari doesn't yet, and the libWebRTC default is off. A common reason servers are still on DTLS 1.2 is OpenSSL, which only added DTLS 1.3 in version 4.1, released in October. If your media server is a hosted product, this is a question for your vendor, and it's a fair one to ask this week. If you run it yourself, check which TLS library it links against.

Two details from that post stuck with me. First, `getStats` can't tell you whether a post-quantum exchange happened. To confirm it, you capture a call in Wireshark and look for `X25519MLKEM768` in the ServerHello. Seeing it in the ClientHello only means it was offered. Second, the hybrid key share is 1216 bytes, so the ClientHello no longer fits in one packet. More packets in a handshake means more ways for one lost packet to delay the connection. That matters on a district network in a room full of Chromebooks, and I'd test connect times on a bad network before I turned anything on globally.

One thing you can skip: TURN over TLS. The post points out that TURN's TLS only wraps media that's already encrypted by DTLS, so it isn't where the exposure is.

## Hop 3: the keys that sign things

In EdTech, a lot of trust is signatures. LTI 1.3 launches are signed JWTs, and the [1EdTech Security Framework](https://www.imsglobal.org/spec/security/v1p0/) says the `alg` value should be RS256, the default, and that other algorithms limit interoperability. Platforms and tools check each other's signatures against published key sets.

That has two consequences. You can't unilaterally switch your tool to a post-quantum signature, because the other side wouldn't know how to check it. And there's nothing for you to migrate today. What you can do is make sure that when the ecosystem moves, you aren't the reason it takes a year. Know where your private keys live. Publish them through a key set endpoint so you can rotate without a coordinated outage. Don't hard-code an algorithm or a key size in six places. If you've ever read my post on [LTI launches failing on district devices](/blog/lti-launch-cookies-district-devices/), it's the same kind of work: boring plumbing that matters when something upstream changes.

Mozilla's advice for certificates fits here too. Get your renewals on ACME so replacing a certificate is a routine event instead of a ticket. If a new algorithm or an incident forces a swap, you want that to take minutes.

## Where I'd put the effort first

A useful way to rank this is by shelf life. How long does this secret need to stay secret? A live lesson is mostly a live moment. If somebody decrypts a recording of a vocabulary quiz in ten years, not much is lost. Rosters, grades, recordings that get stored, and anything tied to a student's identity are different. They have a long life, and I'd move those paths first. That's my own judgment, not a published ranking, and your risk may look different.

So here's the afternoon version:

1. Check the key exchange on your load balancer or CDN, and fix the listener policy if it's the old default.
2. Check `tlsVersion` on a real call, and ask your media server vendor, or read your own stack, about DTLS 1.3.
3. Write down every place a private key lives and how you'd rotate it.

None of that is a migration. It's an inventory, and the inventory is the part the NSA's own advice leads with. I'd rather find out today that I'm on the old default than learn it in a customer's security questionnaire.

What I don't know is how urgent the unnamed discovery really is, and neither does anyone writing about it in public. That's the argument for doing the dull parts now. If it turns out to be a narrow problem, you lost an afternoon. If it doesn't, you've already done the part that takes the longest to notice.
