---
title: "Projects"
slug: projects
date_published: 2026-08-15T20:48:58.000Z
date_updated: 2026-09-10T12:00:00.000Z
description: "Projects by Costa Fotiadis: Omarchy plugins, Command Palette extensions for Windows, plugins for coding agents, Android tools, web projects, and the Just Eat Takeaway.com apps from the day job."
original_url: https://www.costafotiadis.com/projects/
groups:
  - name: JET
    note: day job
    projects:
      - title: Just Eat Takeaway.com
        body: true
      - title: Google Play
        image: ../../images/2026/08/Screenshot-2026-08-16-002709.png
        alt: "The Just Eat: Food and Shops listing on Google Play, 4.6 stars from 1.14m reviews, 10m+ downloads, Editors' choice"
        focus: left top
        links:
          - { label: Google Play, href: "https://play.google.com/store/apps/details?id=com.justeat.app.uk" }
  - name: Omarchy
    note: plugins
    projects:
      - title: Android Dev
        blurb: A companion plugin for the typical stuff an Android developer does on the day-to-day. Devices, packages, developer toggles, screenshots and recording, APKs, the emulator, scrcpy with a strip of the phone's keys beside it, and wireless debugging by QR code. The Omarchy port of my ADB Extension, except it escalated.
        image: ../../images/2026/09/android-dev-showcase.jpg
        video: /projects/android-dev-showcase.mp4
        alt: The droid in the Omarchy bar lights up as a phone connects, then the panel opens a scrcpy mirror with its strip of keys, flips Layout bounds on the phone, a recording starts and stops from the strip, and the cable comes out
        links:
          - { label: GitHub, href: https://github.com/CostaFot/omarchy-android-dev }
          - { label: Marketplace, href: https://plugins.omarchy.org/plugin.html?id=costafot.omarchy-android-dev }
      - title: Inappropriate Clippy
        blurb: Clippy as-a-plugin, on the Omarchy bar. He walks, parks between your widgets and mouths off every few minutes. You can slap him, drag him around, or fling him off the end of the bar. He gets a last word in.
        image: ../../images/2026/09/clippy-showcase.jpg
        video: /projects/clippy-showcase.mp4
        alt: Clippy on the Omarchy bar gets slapped, dodges a middle-click, is dragged and thrown off the end, leaves a tombstone, and gets lobbed back in
        links:
          - { label: GitHub, href: https://github.com/CostaFot/omarchy-inappropriate-clippy }
          - { label: Marketplace, href: https://plugins.omarchy.org/plugin.html?id=costafot.clippy }
          - { label: Docs, href: https://costafot.github.io/omarchy-inappropriate-clippy/ }
      - title: Markets
        blurb: Stocks, crypto and currencies in the Omarchy bar. A ticker strip with your money-losing favourites, and a keyboard-driven panel with search, watchlist, portfolio and charts. A much funnier port of my Command Palette extension, since there were no Microsoft Store constraints to fight this time.
        image: ../../images/2026/09/markets-showcase.jpg
        video: /projects/markets-showcase.mp4
        alt: The Markets strip ticking in the Omarchy bar, then the panel searching for apple, opening AAPL's chart and adding it to the watchlist, Escape back out, and a middle click refreshing the strip redder
        links:
          - { label: GitHub, href: https://github.com/CostaFot/omarchy-markets }
          - { label: Marketplace, href: https://plugins.omarchy.org/plugin.html?id=costafot.omarchy-markets }
      - title: Always-On Display
        blurb: Always-on display for Linux. I use Arch btw.
        image: ../../images/2026/11/aod-showcase.jpg
        video: /projects/aod-showcase.mp4
        alt: A click on the monitor icon in the Omarchy bar blacks out the desktop to a dim clock and date over the wallpaper, with the song playing and a green spectrum analyser under it; the edges glow purple then green as Discord and WhatsApp icons appear, the clock ticks to 22:00 and everything fades to red, and Escape brings the desktop back with the video still playing
        links:
          - { label: GitHub, href: https://github.com/CostaFot/omarchy-aod }
          - { label: Marketplace, href: https://plugins.omarchy.org/plugin.html?id=costafot.aod }
      - title: Yeet
        blurb: Share to Telegram and Viber from the bar, from Brave and from Files. Clipboard, files, and videos that `yt-dlp` grabs from a copied link. Replaces the download, open folder, find window, drag-drop dance.
        image: ../../images/2026/09/yeet-preview.png
        alt: Brave's right-click menu with Share to Telegram and Share to Viber entries
        links:
          - { label: GitHub, href: https://github.com/CostaFot/omarchy-yeet }
      - title: Autoduck
        blurb: Mutes the music tab when another browser tab starts playing audio, and unmutes it a couple of seconds after that stops. Browser audio only. Music is muted, not paused, so the track keeps advancing silently.
        image: ../../images/2026/09/autoduck-preview.png
        alt: A plush duck holding a knife
        links:
          - { label: GitHub, href: https://github.com/CostaFot/omarchy-autoduck }
          - { label: Marketplace, href: https://plugins.omarchy.org/plugin.html?id=costafot.autoduck }
  - name: Agents
    note: plugins
    projects:
      - title: Clippy for Claude Code
        blurb: Clippy in the band above the Claude Code prompt. He watches as you `sudo`.
        image: ../../images/2026/12/claude-clippy.png
        alt: "Clippy above the Claude Code prompt after the agent ran a sudo command: It looks like you're giving the robot root. Want help writing the incident report? Slap, Kill and Hide buttons under it"
        focus: left bottom
        links:
          - { label: GitHub, href: https://github.com/CostaFot/claude-inappropriate-clippy }
      - title: VCS Widget
        blurb: IntelliJ-style VCS popup, commit dialog and log, inside bb.
        image: ../../images/2026/09/vcs-widget-preview.png
        alt: The branch popup, the commit panel and the git log under a bb thread header
        links:
          - { label: GitHub, href: https://github.com/CostaFot/bb-plugin-vcs-widget }
          - { label: Marketplace, href: https://getbb.app/marketplace/vcs-widget }
  - name: Windows
    note: Command Palette
    projects:
      - title: ADB Extension for Command Palette
        blurb: A Windows 11 Command Palette extension (PowerToys) for Android devs. Exposes common ADB operations directly from the command palette. Wrote this cause I kept repeating the same ADB commands on the terminal.
        image: ../../images/2026/09/adb-listing.png
        alt: The ADB extension listing image, a command palette full of adb commands
        links:
          - { label: GitHub, href: https://github.com/CostaFot/AdbExtension }
          - { label: Microsoft Store, href: https://apps.microsoft.com/detail/9nhdx4xwcngs }
          - { label: WinGet, href: https://github.com/microsoft/winget-pkgs/tree/master/manifests/c/CostaFotiadis/ADBExtensionforCommandPalette }
          - { label: Post, href: /it-looks-like-youre-trying-to-build-an-extension-for-command-palette/ }
      - title: Markets Extension
        blurb: Stock, crypto and currency data on the Command Palette dock. Bring your own API key (Twelve Data or Finnhub). Watchlist, favourites, a portfolio with cost basis, and a news ticker.
        image: ../../images/2026/08/cover--1-.png
        alt: The Markets extension listing image
        links:
          - { label: GitHub, href: https://github.com/CostaFot/MarketExtension }
          - { label: Microsoft Store, href: https://apps.microsoft.com/detail/9MV7M639533Q }
          - { label: WinGet, href: https://github.com/microsoft/winget-pkgs/tree/master/manifests/c/CostaFotiadis/MarketsExtensionForCmdPalette }
      - title: Agents Panel
        blurb: Shows how much of your Claude Code, Codex and Copilot quota you have burned, on the Command Palette dock. Polls the same endpoints the apps use. Will it steal your tokens? Hah!
        image: ../../images/2026/08/main_listing.png
        alt: The Agents Panel listing image, usage bands for Claude, Codex and Copilot
        links:
          - { label: GitHub, href: https://github.com/CostaFot/agents-panel-extension }
          - { label: Microsoft Store, href: https://apps.microsoft.com/detail/9N8KK0W45HG8 }
      - title: Visualizer
        blurb: A live audio visualizer on the Command Palette dock. Block bars, braille, or a full oscilloscope in the palette.
        image: ../../images/2026/09/visualizer-listing.png
        alt: The Visualizer extension listing image
        links:
          - { label: GitHub, href: https://github.com/CostaFot/visualizer-extension }
          - { label: Microsoft Store, href: https://apps.microsoft.com/detail/9P2R1MXQP49Z }
      - title: DogeClock
        blurb: A floating desktop clock in Kotlin Multiplatform and Compose Desktop. A rewrite of a perfectly functional 100-line PowerShell script, because it had to be done.
        image: ../../images/2026/09/dogeclock-hero.png
        alt: The DogeClock hero image
        links:
          - { label: GitHub, href: https://github.com/CostaFot/KMPClock }
          - { label: Releases, href: https://github.com/CostaFot/KMPClock/releases }
          - { label: Post, href: /at-the-mountains-of-madness-rewriting-a-100-line-powershell-script-as-a-kmp-desktop-app/ }
  - name: Android
    note: apps
    projects:
      - title: apk-stream
        blurb: An Android device on the browser. Kind of.
        image: ../../images/2026/12/apk-stream-showcase.jpg
        video: /projects/apk-stream-showcase.mp4
        alt: The Not a Phone sample app starts in a browser tab in 5.2 seconds, then a cursor paints every square of its touch test
        links:
          - { label: apk-stream.costafotiadis.com, href: "https://apk-stream.costafotiadis.com/" }
          - { label: GitHub, href: https://github.com/CostaFot/apk-stream }
      - title: Deckard
        blurb: "An AI-slop detector for Android. An old wizard sits on the edge of your screen. Double tap his hat and he reads the post in front of you, then goes over it with a red pencil: Slop, Mixed or Human. Pangram does the actual judging."
        image: ../../images/2026/12/deckard-showcase.jpg
        video: /projects/deckard-showcase.mp4
        alt: An old wizard leans in from the edge of a phone and marks the posts in a feed with a red pencil. He crosses one out as Slop and explains himself in a speech bubble, ticks one paragraph and strikes another on a Mixed one, and calls a post circled with a finger Human
        links:
          - { label: GitHub, href: https://github.com/CostaFot/deckard }
  - name: Web
    note: sites & plumbing
    projects:
      - title: Get in the Fkin Taxi
        blurb: A comedy roguelite inside a taxi app. Five appointments, no car.
        image: ../../images/2026/12/fkin-taxi-showcase.jpg
        video: /projects/fkin-taxi-showcase.mp4
        alt: A day in the game starts, Gary Two Phones takes a ƒ35 offer to drive to the dentist, the radio covers a noise like a duck being lied to, a quick favour turns out to be a wardrobe and costs ten minutes, and the taxi still gets there one minute early
        links:
          - { label: Play, href: "https://dice-and-taxis-production.up.railway.app/" }
          - { label: GitHub, href: https://github.com/CostaFot/dice-and-taxis }
      - title: Things
        blurb: Links, ideas, notes, photos and videos I send myself. I type `/things <url> <comment>` into a Claude Code session on the phone, the agent fetches the title, tags it, commits, and Railway rebuilds.
        image: ../../images/2026/09/things-site.png
        alt: The things feed
        links:
          - { label: Feed, href: /things/ }
          - { label: Post, href: /building-things/ }
      - title: Lab
        blurb: Small web experiments. Some of them are strangely addictive.
        image: ../../images/2026/09/lab-nebula.gif
        alt: The Nebula experiment, a swirling particle galaxy
        links:
          - { label: Lab, href: /lab/ }
          - { label: Source, href: https://github.com/CostaFot/costafotiadis.com/tree/main/src/pages/lab }
      - title: The Graveyard
        blurb: The global leaderboard for the best Clippy slappers out there.
        image: ../../images/2026/09/clippy-graveyard.png
        alt: The graveyard leaderboard, styled as systemctl and coredumpctl output
        live: graveyard
        links:
          - { label: graveyard.costafotiadis.com, href: https://graveyard.costafotiadis.com/ }
          - { label: GitHub, href: https://github.com/CostaFot/clippy-leaderboard }
      - title: Extension stats
        blurb: One dashboard for install numbers across the four extensions. GitHub Actions records Store and release downloads daily onto an orphan branch, and the page reads the CSVs straight from GitHub.
        image: ../../images/2026/09/stats-site.png
        alt: The install stats dashboard
        live: stats
        links:
          - { label: costafotiadis.com/stats, href: /stats/ }
          - { label: GitHub, href: https://github.com/CostaFot/stats }
      - title: Hit counter
        blurb: A retro visitor counter rendered as an SVG, backed by Umami. Six styles, odometer, LED, LCD, strip, nixie, flip. Scroll down and find out
        image: ../../images/2026/09/hit-counter-styles.png
        alt: The six hit counter styles
        links:
          - { label: GitHub, href: https://github.com/CostaFot/hit-counter }
      - title: Claps 🍺
        blurb: The beer button under every post. A Flask app on Railway with Postgres, a Telegram ping per clap, and a weekly cron that commits the counts to a repo as JSON so nothing gets lost.
        links:
          - { label: GitHub, href: https://github.com/CostaFot/claps-api }
      - title: Flagstone 🚩
        blurb: A primitive feature management tool. I use it for my own personal projects in order to turn stuff on/off without worrying about distribution on Microsoft Store/Google Play etc. It is a simple [ktor](https://ktor.io/) app on [Railway](https://railway.com/). In the end, it's all just a json file, eh? 😊
        links:
          - { label: GitHub, href: https://github.com/CostaFot/flagstone }
---

## Just Eat Takeaway.com

**_Mid 2010s_** I thought it would be nice if I got some steady employment so I could reliably pay my rent.

The app(s) go by many names these days – [Just Eat](https://www.just-eat.co.uk/), [Lieferando](https://www.lieferando.de/en), [Thuisbezorgd](https://www.thuisbezorgd.nl/) and a bunch of others.

The last published figure was 79 million active consumers, at the end of 2024.

![The Just Eat: Food and Shops listing on Google Play, 4.6 stars from 1.14m reviews, 10m+ downloads, Editors’ choice](../../images/2026/08/Screenshot-2026-08-16-002709.png)

The trick in writing a nice android app is making it extensible for:

-   migrations
-   buyouts
-   mergers
-   new markets
-   abandoned markets (!)
-   ....and all sorts of corporate takeovers

The JET android app mono-repo has been through quite a few of those throughout the years. 🫡
