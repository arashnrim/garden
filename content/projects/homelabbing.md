---
title: Nusantara (home lab)
created: 2025-06-06
tags:
  - ember
---

A home lab is an environment consisting of running servers, services, and infrastructure setups at home, usually created as a form of exploration or interest. Home labbing taps into the personal setups already readily available at home (networks and devices).

> [!abstract] The state of things
>
> **What's the setup like now?** A control plane federation
>
> - Komodo is running on one device, with the Periphery agents in other devices feeding back to it
> - Renovate is paired with Komodo, making automated image updates possible whenever a new version of a service is available
> - The Server instance is able to control the Docker Engines within each other device, but the devices' Engines are not connected (i.e. in an orchestrated manner à la Docker Swarm/Kubernetes)
> - The devices are connected to each other another and usually accessible over Tailscale
> - I'm currently experimenting with [[pip|Pip]] to see its capability and safety in handling dangerous tasks in a recoverable manner. Check out the devlog in that note!

> [!info] I'm just an email away!
>
> If you're curious about something in here that you'd like some clarification about, feel free to [reach out](https://arash.codes/#connect)! I'm more than happy to reply or even just say hi. :)

My home lab's name is _Nusantara_, meaning archipelago[^1] in Malay. I think it's such an apt descriptor of how things are now — a federation of devices each with their own strengths, doing their own things, but still connected together nonetheless.

# Overview

The two diagrams below that show different aspects of the home lab:

```mermaid
graph TB
    ext["External Device<br/>(e.g. iPhone)"]
    extClient["Tailscale client"]

    ext -- "Public-facing endpoint<br/>(i.e. <code>xxx.arash.codes</code>)" --> dns
    ext -.- extClient
    extClient -- "Public-facing endpoint<br/>(i.e. <code>xxx.arash.codes</code>)" --> dns

    subgraph internet["Internet"]
        subgraph cf["Cloudflare"]
            subgraph dns["Cloudflare DNS"]
                a1["A record<br/>(<code>100.xxx.xxx.xxx</code>)"]
                a2["A record<br/>(<code>5.xxx.xxx.xxx</code>)"]
            end
        end
        subgraph ts["Tailscale"]
            magicDNS["MagicDNS"]
        end
        subgraph vps["VPS<br/>(<code>5.xxx.xxx.xxx)"]
            caddy["Caddy"]
        end
        timeout@{ shape: stop }

        a1 -- "Resolves<br/>(Connected to tailnet)" --> caddy
        a1 -- "Fails<br/>(Not connected to tailnet)" --> timeout
        a2 --> caddy
        caddy -- Reverse-proxies using --> magicDNS
    end

    subgraph home["Home Lab Node<br/>(e.g. Raspberry Pi, Mac mini, ThinkCentre)"]
        intClient["Tailscale client"]
            subgraph docker["Docker"]
                service["Service<br/>(e.g. Joplin Server, n8n)"]
            end

        intClient --> service
    end

    magicDNS --> intClient
```

The **service access diagram** (above) shows the way a client (e.g. my phone on the go), can connect to and access the services running in Nusantara through a chain that bridges it to the internet.

The client has two means of connecting:

- Via a public-facing domain (e.g. `XXX.arash.codes`), through which the request is routed through Cloudflare DNS. The subdomains are routed via A records to a public-facing VPS that handles routing using Caddy. If the service is meant to be private, the A record points to an internal IP used by Tailscale, meaning only a device connected to the tailnet can resolve and connect to it.
- Directly using Tailscale's MagicDNS (e.g. `100.XXX.XXX.XXX:PORT` or `DEVICE-NAME:PORT`). New or private services are typically connected to this way, until I find the time to update the Caddy configuration on the VPS to include the appropriate subdomain to enable routing. This connection only works if the client is connected to the tailnet using a Tailscale client. Unfortunately, iOS makes this a headache since the `http://` scheme has to also be typed out entirely.

```mermaid
graph TD
    internet["Internet"]@{ shape: cloud }

    subgraph isp["Internet service provider"]
        cgnat["Carrier-grade NAT"]@{ shape: cloud }
    end

    internet ==> isp

    subgraph home["Home network"]
        ont["Optical Network Terminal"]
        nhld["Non-home lab device"]@{ shape: console }
        pi["Raspberry Pi"]@{ shape: console }
        pc["PC"]@{ shape: console }
        us["Unmanaged switch"]
        mac-mini["Mac mini"]@{ shape: console }
        thinkcentre["ThinkCentre"]@{ shape: console }

        subgraph router["Router"]
            wap["Wireless access point<br />(Wi-Fi 6)"]
            ethernet["Ethernet<br />(x4)"]
        end

        ont --> router
        ethernet --> nhld
        ethernet --> pi
        ethernet --> pc
        ethernet --> us
        us --> mac-mini
        us --> thinkcentre
    end

    cgnat ==> ont
```

The **network diagram** (above) shows a technical overview of how the nodes in Nusantara are connected to the internet. Like most household networks, my ISP provisions broadband access through optical fibre. From there, through a series of networking devices (an ONT, consumer router, and unmanaged switch), internet connectivity is provisioned to each node in the network via Wi-Fi and/or Ethernet.

It's worth noting that my ISP uses [carrier-grade NAT](https://en.wikipedia.org/wiki/Carrier-grade_NAT) (CGNAT), which shares a single public IP address between many customers often with cost- and resource-saving benefits. Unfortunately for me, this implementation causes several issues:

- Port forwarding is not supported, meaning conventional means of allowing external internet traffic into the home network is no longer supported. Found this out the hard way a long time ago when trying to set up a Minecraft server to no avail.
- Dynamic DNS, an alternative method to port forwarding, also is not supported.
- Accessing services within the network becomes harder, and alternatives (e.g. Tailscale and Cloudflare Tunnels) have to be looked into to access services from the internet.

> [!info] Additional resources
>
> - [GitHub repo for setup + config files](https://github.com/arashnrim/homelab)

# Setup

- Raspberry Pi 4 Model B (decommissioned)
  - 64-bit ARM Cortex-A72 [[central-processing-unit|CPU]]
  - 4 GB LPDDR4-3200 SD[[random-access-memory|RAM]]
  - 32 GB microSD internal storage
- Mac mini (active)
  - 64-bit Apple M2 [[central-processing-unit|CPU]]
  - 16 GB LPDDR5-6400 SD[[random-access-memory|RAM]]
  - 256 GB SSD internal storage
- Lenovo ThinkCentre M910q (active)
  - 64-bit Intel Core i5-6500T [[central-processing-unit|CPU]]
  - 8 GB PC4-2400T (DDR4-2400) [[random-access-memory|RAM]]
  - 256 GB SSD internal storage
- Custom-built PC (primary device)
  - 64-bit Intel Core i5-13500 [[central-processing-unit|CPU]]
  - 32 GB DDR4-3600 [[random-access-memory|RAM]]
  - 1 TB + 1 TB SSD internal storage
  - 8 GB NVIDIA RTX 3070 Ti
- VPS (active)
  - 64-bit 2 vCPU cores
  - 2048 MiB [[random-access-memory|RAM]]
  - 64 GiB internal storage

# Current plans

## Architectural

- ~~Explore container orchestration with either Kubernetes (k8s) or Docker Swarm~~ (scrapped; see the [[#Devlog|devlog]] on 22 November 2025)
  - Currently, the home lab is preliminarily linked through instances of the Komodo Periphery agent and an instance of the Komodo Core agent (running on the VPS) that allows me to interact with the Docker Engine of all three (ThinkCentre, Pi, and Mac) devices — though still isolated, they are all connected to one console

## Onboarding

- ~~Onboard Mac mini into setup~~ (done!)
  - Prepare a separate home lab user — I still want to be able to use the Mac regularly as a desktop
    - The setup for doing this seems more complicated such that the technicality overweighs the convenience. I've opted to installing [OrbStack](https://orbstack.dev) alongside the current default user instead of going with a separate home lab user

2. Source and install upgraded memory and storage devices for ThinkCentre
   - 8 GB DDR4-2400 → ~16+ GB DDR4-2400
   - 256 GB → ~1 TB
   - The memory crisis is not going away anytime soon, therefore so will the shelving of this step 🤡
3. ~~Onboard ThinkCentre into setup~~ (done!)
   1. ~~Read more about [Proxmox VE](https://proxmox.com/en/products/proxmox-virtual-environment/overview) and virtualisation~~
   2. ~~Prepare and install Proxmox VE as main interface~~
   - I made a conscious decision to switch to Debian instead of Proxmox; the latter is currently a bit too overkill, and trying to learn it is making my head hurt. Why not stick to something I'm comfortable with for the time being?
4. ~~Offload services on the Raspberry Pi to the ThinkCentre~~ (done!)
   - The only service left that remains is a Dockerised Discord bot that can be safely shut down (no users at this time...)

# Devlog

**15 November 2026**

- I've patched up a pretty major security gap in the VPS due to the way Docker exposes ports by default — [somewhere in its documentation](https://docs.docker.com/engine/network/port-publishing/), it states that publishing container ports is insecure by default; it exposes the port on all interfaces (`0.0.0.0`) unless explicitly specified with a loopback address (`127.0.0.1`).
  - That meant that, for a while, anyone could've circumvented the Cloudflare DNS + Caddy pairing that should've restricted access to important services hosted on the VPS (e.g. Komodo Core); instead of visiting the restricted subdomain, they could instead explicitly connect to the IP address and port (i.e. `http://5.XX.XX.XX:90YY`).
  - I've since updated the Compose files for the relevant services to use the loopback address, closing the gap. An Nmap scan successfully shows the closed ports. Phew!

**8 November 2026**

- I've given [[pip|Pip]] a rather sweeping mandate to manage this home lab, but I'm eyeing its progress very closely. Surely nothing bad will come out of this, right?
- I'm looking further into enhancing my backup process and also consolidating common services — particularly back-end services like databses that can have multiple containers of the same version running on the same device.

**30 October 2026**

- I'm not sure why I haven't done this, but I've finally set up [Fail2Ban](https://github.com/fail2ban/fail2ban) on my VPS as well. I've further solidified the VPS by updating some ufw rules to toughen its security.
- While I'm at it, I've taken some additional precautions to adopt a more security-oriented approach to my devices, including enforcing SSH key-only authentication for my devices. I think it's a bit over the top, but a good experiment to play around with nonetheless!

**31 August 2026**

- I'm finally checking out [Ansible](https://docs.ansible.com) as a potential automated orchestrator of actions within Nusantara! This has been on my to-do list for a while, and I've suddenly started work on it on a whim. Let's see if this goes somewhere.
  - I currently played around and gotten an inventory file (`inventory.ini`) and a basic playbook copied over from the documentation's example that pings the devices and prints a message ("Hello world") to begin with. Considering how things turned out okay, I think it's safe to proceed.
  - I spent a lot of time figuring out why Ansible "hangs" sometimes when checking your inventory (e.g. by performing a ping test using `ansible <host> -m ping -i inventory.ini`), and chances are that it's likely due to connectivity problems. Setting verbose mode (`-v`) might help.
  - One of the issues I faced was that Ansible "hangs" when I try pointing to the local IP address of one of the devices. I found out by playing around that using the Tailscale MagicDNS names (e.g. `mac-mini`), it's possible to invoke and refer to them as well. Tailscale saves the day again!

**6 May 2026**

- I finally got off my butt and upgraded Komodo (which includes the Core and Periphery) across all the devices in Nusantara! Took a bit of troubleshooting, but everything worked out well. A major pain point was that I lost the original populated `.env` file for the periphery, so I looked at the documentation and worked backwards (and looked at the upgrade guide) to see what needs to be changed. All in all, though:
  1.  You need to upgrade the Core to v2+ so that you can head into Settings and copy the public key.
  2.  Under Settings > Onboarding, create an onboarding key for each device you'd like to add to Komodo.
  3.  Toggle the "Privileged" switch so that Komodo can update your existing servers.
  4.  Here's the rough `.env` I used for the Periphery nodes:

      ```
      PERIPHERY_CORE_ADDRESS=XXX.XXX.XXX
      PERIPHERY_CONNECT_AS=XXX
      PERIPHERY_ONBOARDING_KEY=XXX
      PERIPHERY_CORE_PUBLIC_KEYS=XXX
      PERIPHERY_INCLUDE_DISK_MOUNTS=/etc/hostname
      ```

**11 April 2026**

- Something went terribly wrong with my Raspberry Pi one day after performing a full upgrade where it just won't wake up anymore. I've decided to format the microSD card, effectively resetting it
  - This is a good chance to entirely decouple the Raspberry Pi from doing any mission-critical stuff in the home lab besides data storage! It'll make it easier for me to maintain the Samba store since that's all I'm focusing on when working on the Pi

**16 January 2026**

- I'm playing around with the idea of giving this home lab the name _Nusantara_ ("archipelago" in Malay). It just feels so perfect in many ways, and I think I'm going to commit to using that as a name moving forward
  - It fits exactly with how this home lab is set up: a federation of separate devices working in unison, exactly like a collection of islands in an archipelago!

**3 January 2025**

- Made the switch to `ufw` from `firewalld` because of one certain issue where Docker keeps complaining about IPv4. I can't really explain what the error is because I don't really understand it, but I know that it has to do with `firewalld` and `nftables` instead of the native `iptables` that Docker is comfortable with

**2 January 2025**

- Continued work on migrating over things to the VPS and further securing it
  - My home lab now no longer has any dependence on Cloudflare Tunnels; everything's been migrated over to the VPS now with Caddy handling the routing!
  - I've adopted `firewalld` to secure the VPS' ports to try to mitigate attacks on the public IP address of the VPS
  - I've played around with Caddy even more and learnt a lot about what it can do. One of the most exciting things is implementing a redirect for any subdomain (`*.arash.codes`) to the root domain `arash.codes`

**1 January 2026**

- I might've made a rash decision to throw money for a VPS... but can I _really_ say that it was a rash decision if I've been thinking about it for a while?
  - Having access to a VPS now means that I can work around all my CGNAT issues, and that means I can play around with networking on a more intricate manner
- Pangolin seems like a good thing to try out, but might it conflict with the Tailscale implementation I already have going on now?

**31 December 2025**

- After the disaster that was [[#28 December 2025|running `rm -rf /*`]], I decided to reinstall Debian on the ThinkCentre. The backup scripts I vibe-coded really came in clutch — it restored all but one of my services running on Docker, and I'm pretty happy with how that turned out!
- Tailscale might encounter an issue where it has to fight other services in overwriting the `/etc/resolv.conf` file. [Tailscale discusses this in their docs](https://tailscale.com/kb/1188/linux-dns?q=dns+fighting#dhcp-dhclient-overwriting-etcresolvconf), but it's pretty short and I couldn't find much info besides the clue of installing `systemd-resolved`. Here's what you need to do after installing it:

  1.  Enable and start the system service.

      ```
      sudo systemctl enable systemd-resolved
      sudo systemctl start systemd-resolved
      ```

  2.  Edit `/etc/systemd/resolved.conf` and add a preferred DNS server of your choice. This will apply to all interfaces globally.

  3.  Restart the system service and check its status.

      ```
      sudo systemctl restart systemd-resolved
      resolvectl status
      ```

  4.  If MagicDNS is still not working as expected, disable and re-enable MagicDNS on the server again.
      ```
      sudo tailscale set --allow-dns=false
      sudo tailscale set --allow-dns
      ```

- Goodbye Portainer, hello Komodo! I've finally ported over all my Docker containers + Compose files over. I did this for several reasons:
  - I liked the idea that Komodo is fully open-source, compared to Portainer that has some business/enterprise offerings and feature paywalls
  - I found Komodo's interface a lot easier to navigate than Portainer's, and it's easy to configure stacks and containers
  - Komodo has built-in support for webhooks and Git-centralised Compose files (yes, Portainer has this too)
  - Komodo has an exposed API that I can interact with. I can probably hook Pip up to this!
- Happy new year, btw 🤩
- I think I've configured a flow between Renovate, GitHub, and Komodo that allows the semi-auto-updating (still needs my review to merge the PR) of my home lab's services. It's not exactly the same as the Reddit post I saw yesterday, because it has a small catch that I'm not as satisfied with
  - Instead of using webhooks and redeploying when the Docker Compose files get updated, I run a cron job every midnight that pulls the repository and updates the files if there are any updates. The main reason behind this is that the Komodo instance is only available behind Tailscale, and GitHub won't be able to call the webhook because the instance is unreachable from the public :(

**30 December 2025**

- I saw a Reddit post about [someone setting up Renovate, Forgejo, and Komodo together](https://www.reddit.com/r/selfhosted/comments/1pywu5v/i_finally_setup_komodo_forgejo_renovate_for/). Seems pretty enticing — would be really nice to have an auto-updatable home lab stack with my Git repo of Compose files!
- I finally upgraded n8n to v2.0+, which [fixes a super annoying issue](https://docs.n8n.io/2-0-breaking-changes/#return-expected-sub-workflow-data-when-the-sub-workflow-resumes-from-waiting-waiting-for-webhook-forms-hitl-etc) that bricked an important custom tool for Pip. I'm glad that the devs managed to identify and solve the issue!
  - The gist of it is this: before v2.0, AI agents that call other n8n subflows that have some asynchronous task (e.g. asking and waiting for human approval) may obtain an unexpected output: the input itself!
  - If my tool is to run a shell command, given the input of the command to run, the AI agent will see the output of the command to run again instead of seeing the exit code, standard output, and standard error as expected

**28 December 2025**

- Finally figured out how to combine Cloudflare DNS and Tailscale to make an internal service available through a public domain! This means that I can connect to a service `XXX` at `XXX.arash.codes`, but only if I'm connected to my tailnet. If you're curious, the steps are here:

  1.  Create an A (if you want to use the IPv4 MagicDNS address) or CNAME (if you want to use the domain MagicDNS address) and point it to your server connected to the tailnet
      - If you're using a provider like Cloudflare that offers proxying services (that orange cloud next to your record), make sure to disable it — this only works if the provider routes DNS requests only

  2.  Use Caddy (or another web server/reverse proxy service) to route requests coming from `XXX.yourdomain.tld` the local service running on a port on your server. Since my service also implements a self-signed SSL certificate, I'll need to tell Caddy to ignore insecure TLS versions. My Caddyfile looks something like this:

      ```
      XXX.arash.codes {
         reverse_proxy https://localhost:PORT {
       	transport http {
       	  tls
       	  tls_insecure_skip_verify
       	}
         }
       }
      ```

- Guess 👏 who 👏 ran 👏 `rm -rf /*` 👏 instead 👏 of 👏 `rm -rf ./*`?
  - This kinda messed up my ThinkCentre, but I'm so glad that I didn't run `sudo` — that might've irrevocably destroyed my ThinkCentre and forced me to reinstall Debian on that poor guy
  - Lesson learnt: [I've vibe-coded a script](https://github.com/arashnrim/homelab/commit/1fc293199c91d1fc8ae7b9a3b9fc748aa6645f34) that backs up the contents of all the Docker volumes and bind mounts (the important stuff) and throws them to the HDD attached to the Raspberry Pi for safe (enough) storage

**27 December 2025**

- I'm now switching over Uptime Kuma to Checkmate as my primary uptime monitoring tool, mostly because Checkmate exposes an API that's easy to interface with in other places (e.g. my n8n Telegram bot!)
- My obsession with this n8n Telegram bot project has gotten bad to the point where I can't help but create even more tools for the agent to use, and seeing everything come together just scratches my brain the right way...
- Finally settled on Readeck as my bookmark tool of choice, migrating over from Linkwarden and Raindrop.io
  - The primary reason driving this migration is support for highlighting bookmarks on mobile — Readeck's mobile app is pretty solid in this regard, so it does everything I want it to do
  - I also [forked an Obsidian plugin](https://github.com/arashnrim/obsireadeck) that syncs Readeck bookmarks into a vault, so it reduces the friction from passive to active reading (hopefully!)
- Learnt that Tailscale has a wrapper around SSH called [Tailscale SSH](https://tailscale.com/kb/1193/tailscale-ssh) that abstracts the authentication component. In other words, once Tailscale SSH has been configured on a remote device on the tailnet, calling ssh username@magicdns-hostname will cause Tailscale to intercept and approve the authentication automatically. No more passwords or SSH keys!
  - A small caveat with this is that [there doesn't seem to be Windows support](https://tailscale.com/kb/1193/tailscale-ssh#prerequisites) just yet and that you'll need to install [the right version of Tailscale on macOS](https://tailscale.com/kb/1065/macos-variants#which-should-i-choose)

**26 December 2025**

- I must admit that I've been falling down an n8n rabbit hole ever since I truly started playing with it last weekend. I'm now combining many different sub-workflows with an LLM agent to make [[pip|a cute yet helpful assistant]] that can do loads of things, from:
  - Checking up on the state of my home lab (including pinging, seeing if they're connected to the tailnet, and checking the uptime status of some services)
  - Searching up-to-date information on the internet using SearXNG and "factual" (enough) information from Wikipedia
  - Interacting with my saved links in Linkwarden, giving an overview on my ever-growing pile of links to read through and give insights/suggestions on what to read next
  - Fetching my calendar and viewing events from there (not really full CRUD yet though!)
- And there surely will be more to come in the next few days. RIP to my sleep schedule.

**21 December 2025**

- Came across a video from Tailscale that shows a working implementation of Cloudflare DNS with a tailnet, effectively creating a private intranet of public domain names accessible only by authenticated devices connected to the tailnet ([video here](https://youtu.be/Vt4PDUXB_fg?si=uLMY1mb1eWwqBFtk)). Seems pretty interesting, will give it a try!
  - I walk away with my head low as some networking issue throws itself at me once again. I'll try it again when I have the time!

**13 December 2025**

- Came across Pangolin as a potential alternative to Tailscale, and the idea of switching seems pretty promising solely based on what I've been seeing so far:
  - Increasing adoption within home lab users with a considerable majority saying that their experience has been positive
  - Another OSS is another win in my books!
- Also finally started looking at establishing a back up system for all crucial services (i.e. Paperless, Portainer, etc.)
  - Came across `launchd` as macOS' preferred scheduling system over `cron`, so I'm seeing if I can schedule a back-up script to be run once in a while to automatically copy over files to the Raspberry Pi HDD (which is in itself being backed up to Google Drive using `rclone`). Backing up magic in progress!

**11 December 2025**

- Finally took me a long time, but I finally opted to switch over to using keys instead of password authentication for SSH connections between the devices in my home lab. It makes things a lot more seamless — no more having to enter passwords everywhere anymore once SSH keys are set up!

**8 December 2025**

- Awkward story, but... I've accidentally nuked my Debian WSL instance off the face of my Windows PC, so I'm currently planning to cut back on the PC's involvement in the home lab for now. Never let a Stack Overflow answer tell you to run the `--unregister` flag before reading the comment belows it that says "yes, this sets up a new instance of Debian"
  - Docker Desktop is running with the WSL2 integration enabled, meaning that the deletion of the Debian distro entirely messes up Docker. I've currently fixed that problem by pretending Docker doesn't exist and nuking it off my PC, too
- Since WSL2 is now gone, I've opted to running the main development version of this digital garden on GitHub Codespaces. The main issue now lies with somehow trying to get the source content folder on my Windows PC synced with the Codespaces one
  - Found a solution that involves using the GitHub CLI — `gh codespace cp` allows us to use `scp` to transfer items; I've used `doskey` to create `delta-sync`, a macro of sorts that copies over the contents of my source content folder onto the Codespace one
    - Nevermind, `doskey` only somehow persists macros for the current active terminal instance; if you open another one, the macro cannot be called again. I'll need to figure out some alternative for this to work...
- Realised a solution to a semi-long-term issue that's been plaguing the Open WebUI instance running on the Mac. For the longest time, Open WebUI experiences network connectivity issues reaching out to the Ollama instance running on the Windows PC using the internal IP address (`http://192.168.X.XXX:11434`); a temporary workaround has been to use Cloudflare Tunnels to expose Ollama, but I think some Cloudflare magic places a timeout counter such that the connection will terminate after a while (not ideal for LLM tasks, which usually take a while to complete)
  - The solution was to allow Local Networks permissions to OrbStack on macOS. This was something I missed out on a while back, and since I hardly access my Mac by remote connecting into it, I couldn't notice the issue sooner
- Finally migrated the main Portainer CE instance from the Raspberry Pi to the ThinkCentre. It was a lot more tedious because of the mismatch in the backup data, but seems like we're all good for now?

**22 November 2025**

- Learnt more about the concept of orchestration with interactions from LLMs, and decided that orchestration isn't the right path for this home lab (booooo, I'll catch any tomatoes you throw at me)
  - Orchestration frameworks assume fungible compute resources (meaning that it doesn't care _where_ things run, just that it _runs_). This clashes with the current infrastructure I have, where each node (device) in the infra is purpose-built — the Pi is the low-power and always-on coordinator, the Mac is the mid-tier workhorse, etc.
  - Though orchestration is something I'd like to learn _one day_, today might just complicate things more and add more overhead
  - Orchestration might be incompatible with Cloudflare Tunnels, where routes through tunnels are statically mapped; i.e., `subdomain.example.com` will always be mapped to `device-A:port` — practically incompatible with orchestration frameworks that can spawn replicas on any device in the cluster
- Curious about [Ansible](https://www.redhat.com/en/ansible-collaborative?intcmp=7015Y000003t7aWQAQ) and the idea of automating the provisioning (setting up) of devices
  - Might be handy to always ensure that Docker is installed on future devices with Watchtower set up!

**20 June 2025**

- Figured out Samba and managed to get a Samba share working from the external 1 TB HDD connected to the Pi (USB) to the other devices in the home network!
- Came across Radicale and thought it can replace my current contacts + calendar back-up implementation (running on [Wölkli](https://woelkli.com)'s hosted Nextcloud instance)
  - Managed to get Radicale working and ported over all my contact + calendar information successfully

[^1]: If you'd like to be semantic, I'm pretty sure that the etymology of this term is rooted in Javanese and used to refer to the narrower Indonesian archipelago of Majapahit in times past. It's now broadly adopted to refer to the wider Malay Archipelago too!
