---
title: "Quilibrium Dev Stream: QConsole Services, CIRG Lattice Paper, Coppice and Snap Compute"
source: youtube
youtube_url: https://www.youtube.com/watch?v=gXSVDEVFKK4
author: Cassandra Heart
date: 2026-12-01
type: livestream_transcript
topics:
  - q-console
  - megarpc
  - qclient
  - security
  - post-quantum
  - coppice
  - quorum
  - hypersnap
  - roadmap
---

# Quilibrium Dev Stream: QConsole Services, CIRG Lattice Paper, Coppice and Snap Compute (December 1, 2026)

## Stream Agenda

This was a dev stream, which is less presentation focused and goes deeper into the weeds than the normal streams. The agenda, as Cassie posted it on Twitter: a features tour of QConsole, a QClient walkthrough, the new post-quantum libraries, a quick follow-up on the CIRG statement that had just come out, and "one more thing". Cassie opened with "GM to unstructured lattice enjoyers", a reference to the CIRG news she discussed later.

## Network Status (December 2026)

As of December 1, 2026, mainnet is unfrozen and everything is starting to fire on all cylinders, including frame times being back at an appropriate 10-second cadence. Cassie said it is looking very good. The next release is the 2.1.0.26 patch of the 2.1.0 release. It will introduce recursive STARK infrastructure to make the overall proof size on global frames much smaller, which keeps it manageable as more and more shards are added to the network.

As of December 1, 2026, the network has 364 unique provers and 165 unique shards. The Quilibrium team is finally getting past a lot of the annoying bugs that came up on the way through the 2.x upgrade process.

## FFX: Serverless Functions on QConsole

Cassie showed a dev preview of QConsole, which now lists quite a few more services. The first one was FFX. Anyone who has used AWS Lambda will feel very much at home with FFX. As with all of its services, the Quilibrium team strives to provide the closest API compatibility possible, and FFX is no different: it lets you deploy serverless functions.

FFX takes advantage of MetaVM. Cassie said she has now got MetaVM performance very good: it is competitive with QEMU and is actually faster at times. FFX supports a Python 3.12 runtime, a Node.js 24 runtime, and custom Linux images if you want to load your own. These all run on the RISC-V architecture, so if you have been building for other architectures you will need to retarget. It is full RISC-V (Cassie recalled the target string as something like RISC-V 64 IMAC).

In the demo, Cassie created a basic "test hello" function. You can upload the JavaScript directly for the Node.js bundle, upload a Python script or a custom image, or use the built-in code editor, which has the basic handler that any Lambda handler would have. The description is optional. You can set environment variables, which feed into the runtime. You can also set which outbound hosts are allowed, which gives decent control over arbitrary requests; an asterisk allows the function to reach the broader web.

The way FFX works is similar to Lambda: instances are spawned, and they stay hot as long as they are getting recurring calls. When invoked, the runtime spawns relatively quickly and returns the first invocation. Cassie pointed out that this is a VM inside a VM inside the overall network itself. The response contains the "hello from FFX" output, the event details passed in the body, and the resulting status code, so it can be fed into a larger composition of services.

## Relational: SQL Databases on QConsole

As of December 1, 2026, the Quilibrium team planned to roll out Relational in the following days. At launch it supports MySQL. Support for other SQL types, Postgres with its specific syntax, and Amazon Keyspaces / Apache Cassandra / ScyllaDB is planned to follow fast after.

To create a database you name it and choose an instance size, which sets your allocation. The database is available immediately. This is because Relational is a shim that lays over the broader hypergraph: it does not spin up a real SQL instance, it only forecasts what the overall limits will be for you.

In the demo Cassie created an example table with an ID and a name column (you can add any columns you want). From there you can use the SQL editor directly, for example to insert values into the table, look at any table in the database, edit or delete rows, and create your own connection to the database. In the dev build the host was not reachable, but the concept will be the same on the production QConsole.

## MegaRPC: Private RPC Access

Many people are waiting for MegaRPC, because a few services depend on its release, including the bridge. MegaRPC provides the standard RPC interfaces developers already use, as a proxy shim at the application layer. You add the SDK to your project wherever you interact with RPCs today, and plug in values that will feel very familiar because MegaRPC follows the pattern of Alchemy. You then query it like any other RPC. Behind the scenes, the shim reorients the calls in order to make queries against the different networks.

The reason for this, as Cassie said in the previous broadcast, is that RPCs are notoriously not private. Whoever operates an RPC can see the IP address of the connector, whether the call comes directly from a wallet, through a third-party service, or from a background service of an application. The RPC provider sees an IP address, and when the queries are about wallet addresses, it also sees which wallet addresses are associated with it. Cassie called that a very serious privacy problem, with no broad solution for people who want to use RPCs privately.

MegaRPC is a multi-chain infrastructure that pulls in everything as an indexer and then performs ORAM-based queries; the shim turns the actual RPC calls into those queries to retrieve data from all the supported chains. When you create a project, you can choose any network you want: Quilibrium, Solana, Bitcoin, Bittensor, Kaspa, Ethereum and "all the ungodly number of chains". You also specify allowed origins and the project name, and you get an API key. The result is that developers use RPCs the way they always have, while gaining substantial privacy for their users.

Many applications use backend services that proxy their RPC calls, so that their Alchemy or Infura key is not leaked to the app itself. MegaRPC supports proxied calls too: the ORAM query and the API keys can be forwarded through such a proxy and carried over to MegaRPC.

## QClient in QConsole

QClient is getting an update that lets you use it through QConsole, for two reasons. First, not everyone wants to use a command-line interface; Cassie said CLIs can be a big pain. Second, if you use MegaRPC, you can use it as your RPC endpoint and QClient can go through it. As of December 1, 2026, this was only connected to devnet.

The QConsole version of QClient lets you manage your wallet, claim rewards you have earned as a miner, and see more information such as your prover allocations and your keys and aliases. For example, if there is an address you regularly send QUIL or another token to, you can add an alias for it and then refer to it by alias instead of typing the address each time.

It also gives access to the hypergraph primitives of QClient: the deploy and compute options, so you can deploy a token, and the hypergraph schema, so you can have a separate namespace. All of these things also happen behind the scenes when you use the other services, but for a direct line to the network, the QClient portal in QConsole makes it much easier. It also opens up the messaging feature, so you can carry messages over the network and target specific inboxes. Finally, the settings let you specify which node RPC address you use.

## The CIRG Statement and the Lattice Paper

Cassie followed up on the CIRG statement before presenting the post-quantum libraries. Over the weekend before the stream, a new organization was announced: the CIRG, or Cryptography Incident Review Group. According to Cassie, it was announced completely out of the blue by an Anthropic employee, with a list of the cryptographers involved. Cassie said there are quite a few names she has talked to personally and respects significantly as cryptographers.

Cassie found the composition of the group interesting: the majority work either on STARKs or on lattice cryptography, and a few are more generalist; she called Dan Boneh an absolute legend. Very few of them are directly involved in protocol projects themselves. There were a few from Zcash, and Justin, who works at a16z but does a lot on behalf of Ethereum, but otherwise there was little direct relationship to the broader ecosystem. According to Cassie, this set off a lot of alarm bells and ridiculous speculation about what had been found. It did not help that people like Elon Musk suggested RSA-2048 was broken. Her advice: when you hear hyperbolic statements on social media, facts matter, and take everything with a grain of salt.

According to Cassie, one person let it slip early what the paper was about: Charles of Cardano fame posted a hash of the paper title without revealing the title. Someone quickly used Gemini Neon to generate plausible titles until one matched the hash. Cassie found that funny, but said it also added to the speculation before the publication finally came out.

### Why the Paper Matters to Quilibrium

The publication matters to Quilibrium because Quilibrium upgraded to post-quantum cryptography, and this paper is about lattice cryptography, which is partially the field Quilibrium's cryptography uses. Cassie said two important things can be pulled from the statement alone. First, it is a quantum attack, which is concerning: it is concerning that post-quantum cryptosystems have a post-quantum attack. Second, it focuses on Ring and Module Learning with Errors (LWE). These are the two cryptosystems used by ML-KEM and ML-DSA, also known as Kyber and Dilithium.

When the news broke, people asked Cassie how this impacts Quilibrium. Her answer: it does not. When the Quilibrium team was investigating cryptosystems to upgrade to, faster than the Ed448 and BLS48-581 it was using, the very first criterion was to not use NIST standards.

### Why Quilibrium Does Not Use NIST Standards

The reason comes down to history. Cassie said the history of the standards NIST has promoted raises many questions. One example is Dual_EC_DRBG, the deterministic random number generator based on elliptic curves. A few cryptographers raised their eyebrows at the proposal, because some arbitrary values in the construction looked like they could be a backdoor. After the Snowden leaks, it was revealed that Dual_EC_DRBG was in fact compromised: the NSA had pushed NIST to move forward on it, and even paid RSA (the company, not the cryptosystem) to adopt it for widespread use. Cassie said this albatross hanging over NIST should not be ignored, and the Quilibrium team does not ignore it. As a consequence, the team looks very skeptically at standards bodies like NIST promoting certain options over others.

Cassie gave a shout-out to Daniel J. Bernstein, who has been a vocal opponent of the NIST post-quantum selection process, has contributed research with attacks on some of these standards, and has his own post-quantum proposals that NIST did not choose. Quilibrium did choose them: it went with NTRU Prime, and with Falcon, which is based on NTRU lattices. As a consequence, this attack does not affect Quilibrium at all.

### Newer Math and the Pace of AI Research

According to Cassie, the additional algebraic structure of Ring- and Module-LWE is somewhat shaky. Lattices have been a cryptography option since the 1990s, but these two constructions are newer. Cassie said these are unprecedented times with AI: people repeated the "stochastic parrot" claim until the end, and in 2026 the breadth of mathematical research has gone exponential. "If you don't believe that we're in the bend of the singularity, you might want to pay some attention." So, in her view, people should be open to the possibility that new attacks will emerge and that response times will be limited, but should not react early to pure speculation.

### Cassie's Own Research and AI Model Refusals

As a cryptography researcher, Cassie had lent some commentary over the weekend, because OpenAI's model is now doing what Anthropic's models do: becoming far too defensive about which topics it will work on with users. One of the attacks she has been building over the years is a partial break of elliptic curve cryptography, in a very specific case. She has not published it and will not yet: she wants to formalize the findings, because she recently found that some techniques make the attack faster in certain circumstances, and she is nailing down why.

She stressed that there is no broad break of ECC. However, the new Astra 6.2 model picked up on the specific techniques she was using, inferred what the other technique would be, and saw that combining them would effectively be a tool to crack ECC. Instead of the usual warning the models give when they detect something they do not want to help with, the model refused outright. Cassie found that jarring. It means the model can infer how individual pieces of research fit into a broader cryptographic attack, and that it understands cryptographic attacks at a very intuitive level.

She said this not to cause alarm: as of December 1, 2026, nobody has broken trustworthy classical cryptography. But there are forms of attack "lurking in the shadows" that apply to specific situations and circumstances, not publicly known, that Astra is capable of creating. Choosing her words carefully, she said it is incredibly likely that any other model of equal strength is just as capable.

### Cassie's Assessment of the CIRG

Cassie expects this will not be the only publication from this group. Her closing view: the CIRG needs more members from the broader crypto ecosystem and from the security research community. In her opinion, the veil around findings that were not end-of-the-world scenarios should not have been hyped this way, and that was incredibly irresponsible. She said Anthropic in particular, by amplifying it and posting the link with no context and no statement, should be called into question for its behavior.

She also took a small victory lap. The day before the statement came out, she had posted that she expected it to be published the next day, with her reasons for believing it would not be an end-of-the-world situation. In that post she took a shot at a16z, and she characterized what the team composition suggested the paper would be about. It was indeed a quantum algorithm discovery. It was not about the shortest vector problem, which is good news, but it did implicate Ring- and Module-LWE.

### Falcon Is Not Affected

Someone who had read the paper asked about Falcon, because the paper also implicates Module-SIS. Cassie answered that Falcon is fine. Even under the very improbable "galactic" algorithm, which means basically impossible, the parameters a Module-SIS construction needs for the attack to apply are not ones Falcon has. Falcon is safe from this attack.

Her summary: people need to stop hyping, Charles needs to stop talking, and the CIRG needs to grow up a little.

## Coppice: Quilibrium's Post-Quantum End-to-End Encryption SDK

A few days before the stream, in late November 2026, the Quilibrium team released Coppice, its end-to-end encrypted communication layer. Coppice replaces Triple Ratchet and the Channels SDK. Some developers are already looking at it and working out how to integrate it. Cassie walked through how it works for integrators, and how the Quilibrium team integrated it into Quorum.

### SDK Structure and Accounts

Structurally, the Coppice SDK integrates the same way most end-to-end encrypted chat SDKs do. It has bindings for the C ABI, Swift, Kotlin, and Wasm for browsers (or Electron and similar).

Objects in the SDK are grouped by account. In crypto, an account typically means a seed phrase that derives a variety of keys, and Coppice is no different: it is meant to work with seed derivation. It produces a root key. If you are familiar with Double Ratchet, the root key is similar to the identity key, but one level higher: it lets you sign additional devices. In Signal's Double Ratchet (and in the way Quilibrium used Double Ratchet), the identity key and signed prekeys were different objects for different key lifetimes. Coppice works differently: the identity key is a Falcon-512 key, and the device keys are also Falcon-512 keys. The root key is shared across every device under your account. So when you reproduce your identity key, you carry with you, not necessarily your chats, but your ability to be contacted wherever you go.

### Groups

Coppice also has groups, for group chat management. With Triple Ratchet, keeping a group managed required a lot of very complicated multi-party computation arithmetic, and this caused many of the bugs seen on Quorum. Coppice moves to a much simpler structure. The word "coppice" refers to a group of trees, a nod to the ratchet tree approach used (with ECC) in MLS. That approach does not scale very well and has limitations for peer-to-peer or distributed applications, as opposed to applications with a centralized sequencer. Coppice mitigates this by using multiple ratchet trees.

Each group has a specific owner. At the application level there can be moderators or other people with extra powers, but there is one owner, which is conventional for any chat application; even Discord has server owners. Groups can create invites, and membership signing corresponds to accepting and validating invites.

### Audiences, Sends and History

There are three types of audience: a group audience for group chats; a direct audience, account to account; and an account sync audience, an account talking to itself, for synchronizing all of your messages and data across your own devices.

Sending uses a draft and a sequence step, which produce a ciphertext that goes to a given outbox. History messages, for example when joining a group with chat history enabled, or during account synchronization, are atomic operations. History is explicit: it is a consented grant of earlier eras of the chat, and it can be enabled or disabled at the protocol level.

### Hiding Who Talks to Whom

Cassie pointed out that every private chat works differently. Twitter, for example, has end-to-end encrypted chats, but Cassie said it is not a very good form of encryption: a single shared secret. More importantly, Twitter's API receives a message that essentially says "I wish to chat with this person", so the API can correlate who is talking to whom and when.

Coppice takes a different approach, similar to Signal's sealed sender: a message is encrypted to a given participant without revealing the sender. Neither the API nor someone watching the peer-to-peer traffic can determine who is talking to whom.

### Storage, Devices and Recovery

The last piece of the SDK is encrypted SQLite storage, which fails closed if any keys are missing. On identity: one account, multiple independent devices. Recovery works like a typical derivation: your seed phrase plus an app namespace that extends from it. If you import a seed phrase into a different application that also uses the Coppice SDK, the two applications do not conflict and do not overrun each other's namespaces.

### Joining Groups and Recoverable Sends

A group has an owner, members, and a joining process that ensures members get the data the group chat is permitted to provide; the owner indicates when approvals are allowed. On Signal, when you accept an invite and join a group, you do not get the previous history, only new messages. Coppice works the same way, except you can also get the historical messages if that is allowed.

Cassie described a weakness of Signal group chats. When you send a message in a Signal group, your client encrypts the message separately for every other member and sends each copy individually. If one of those sends fails, you get no confirmation that it failed. And someone using a modified client can bifurcate a conversation: send one message to some members and a different message to others. Most people do not use custom clients, but Coppice is a fully open-source, open protocol, so the chance of someone doing this is much higher.

With Coppice, you only send one message; you do not encrypt it separately for each participant. The SDK also handles failed sends. It still supports out-of-order messages, as Double Ratchet does, while confirming that you did send the message and that everyone received it.

### Coppice Inside Quorum

Quorum and other Hypersnap-based applications share the same namespace. If you take your seed phrase to another Hypersnap app, you keep your groups and messages and can keep talking to everyone.

There are also structural levels above that. In Quorum, a group chat can be a plain group chat, a space (similar to a Discord server), or a fully public chat, and Coppice now makes that distinction. A fully public space loses a lot of the privacy features, which is fine because it is a public chat by choice: if you make a chat public, expect it to be public.

The SDK is embedded inside Quorum, and Quorum adds application layers on top: spaces, posts inside those spaces, edits, reactions, and receipts if enabled. These are application details. This gives a much cleaner separation between what is app-specific and what is protocol-specific.

Delivery has a couple of options. Noise is one; the network's onion routing is another, which gives greater defense in depth. If you use the broader network directly and someone runs many nodes, they might be able to de-anonymize you from the traffic. With onion routing, which is what the Quorum proxy uses, you do not have to worry about that.

### Post-Quantum Primitives Only

Cassie added that Falcon-512 keys are used for message signing, and that NTRU is used not only for sealed sender but for all messages. All messages are encrypted with post-quantum primitives. Coppice uses no classical cryptography and none of the post-quantum options implicated by the CIRG. She noted that, as of December 1, 2026, as far as anyone knows ML-KEM is not in danger. But once a quantum algorithm exists, it is a matter of slowly chipping away at it and finding ways to speed up the quantum approach.

## Hexmas Returns

Someone asked on the Quilibrium Discord whether Hexmas was the "one more thing". It was not, but Hexmas is happening again: it unlocked later on December 1, 2026.

## One More Thing: The Hypersnap Panel in QConsole

The "one more thing" was in QConsole. QConsole has had a Hypersnap tab for a while that only said "coming soon". As part of making it easier for people to build things on Quilibrium that people can use on Quorum, the Quilibrium team added much more to the Hypersnap panel.

The panel shows network statistics: total users, daily active users, and the seven-day windowed average. The stats are grouped by UTC day, so the current day is always incomplete, and as you get close to the next day in your own time zone you may see numbers spill over on the right. You can look back up to six months or set custom time frames.

According to Cassie, the data shows steady growth of users on Quorum, Quilcast, VibeShift, the other clients she mentioned in the previous stream, and many new ones. As of December 1, 2026, there are over 30 Hypersnap clients. Most of them, though not all, use self-sovereign signers. Overall usage is trending upward.

What the Quilibrium team finds most remarkable is retention and net switching, which tracks client activity moving to alternative clients: according to Cassie, it is constantly positive. In her view, more and more people are leaving what she called the "network state" world of Farcaster, in no small part because of decisions she called really stupid. One example: telling people that APIs which had always been centralized, and which the Hypersnap side has been working hard to bring into the protocol, are internal, undocumented APIs that are unauthorized to use. Cassie said that sounded like preparation for litigation, so she responded immediately: having worked at Merkle herself, she stated that those APIs were never unauthorized, and that the Merkle team, including Cassie, made some of those APIs explicitly for third parties. She also criticized the same people for having called the banned users "digital Somalians", which she called weirdly racist and weirdly specific. She contrasted Balaji "pontificating from up high" about re-envisioning society, a society that, in Cassie's words, nobody wants him in, with the Quilibrium team's approach of moving forward quickly to grow the network and bring users on board, including onto Quorum. She said growth on that side is steady and expects it to continue.

## Snap Compute: A Turing-Complete Social Network

The Quilibrium team wants to revive Farcaster's original mission of a Turing-complete social network. To do so it is introducing a new primitive called Snap Compute. There has been an open FIP (Farcaster Improvement Proposal) for it for a while; Cassie has been collecting commentary and feedback, there is an open PR to integrate it into the standard, and she has already been implementing it on the Quorum side.

Meanwhile, Snap Compute is in QConsole, as another way to take the composable elements of the network and bring them to life in a social media context. There are already basic examples: loading sprites, and a particle fountain that runs a particle simulation when you press fire. The Snap virtual machine supports fairly fast compute. Other examples render sprites, and there are games people can play.

The game state and executable runtime live on Hypersnap. Sprites are imported by reference, including sprites stored on QStorage or loaded into Quark. For developers who want to test how a snap runs on mobile, there is a previewer, which shows the basic snap as well as the sprite-loading examples and lets you play the games and experiments.

Snap Compute is also interactive. It is not one player playing one game: it is a shared virtual machine that several people can use at the same time. Cassie compared it to a smaller version of a typical crypto VM, but one built for interactive play. The network confirms the resolved state and reconciles it if someone tries to perform actions that do not follow the VM's code, for example cheating in a game.

In summary, Snap Compute lets people author software and share it in an interactive context that can interact with Hypersnap, Quilibrium and, importantly, other networks too; for example, a snap can do a wallet interaction on another chain. Cassie said this inverts an already inverted distributed software model: people can play, remix, send their new version, and grow the ecosystem in unique and fun ways. All of it will be accessible in the Hypersnap feed, on Quorum and on any other Hypersnap client that supports it.

## Q&A: Release Timing

Asked when these features will be live on QConsole, Cassie said it is dangerous for her to answer "when", but committed to this: as of December 1, 2026, FFX and MegaRPC were coming that week. Relational may take a little longer because she wants to smooth out a few edge cases. QClient in QConsole should also land that week. She was willing to commit to that because those features are in a good state.

## Contact

Cassie can be reached as @cass_on_mars on Twitter, via @QuilibriumInc on Twitter, as @cassie on Hypersnap, and on the Quilibrium Discord. She is also on Telegram, but gets a lot of spam there and does not tend to answer messages.
