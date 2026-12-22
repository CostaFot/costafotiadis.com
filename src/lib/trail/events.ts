// What happens on the way. One screen each: a line or two, and usually a
// choice. The numbers are the helpers of `G` in engine.ts; the screen shows
// what a choice cost by comparing before and after, so the words don't have to.
import type { Ev } from './data.ts';

export const EVENTS: Ev[] = [
  // ------------------------------------------------------- 2010 to 2014, or so
  {
    id: 'eclipse', from: 2010, to: 2014.9, w: 2, again: 14,
    text: 'Eclipse has stopped responding.',
    opts: [
      { label: 'Wait', run: (g) => { g.months(1); return 'You wait. It comes back in May.'; } },
      { label: 'Force quit', run: (g) => (g.odds(0.5) ? 'It reopens. The workspace is where you left it. Nobody breathes.' : (g.tests(-10), g.hp(-4), 'The workspace is corrupted. Some of the tests lived in there.')) },
      { label: 'eclipse -clean', if: (s) => s.answers > 0, run: (g) => { g.answers(-1); g.hp(3); return 'It works. The answer has 1,400 upvotes and no explanation.'; } },
    ],
  },
  {
    id: 'r', from: 2010, to: 2016, w: 1.5,
    text: 'R cannot be resolved to a variable. There are 1,163 errors and none of them are real.',
    opts: [
      { label: 'Clean project', run: (g) => { g.hp(-3); return 'There are 1,164 errors.'; } },
      { label: 'Clean project again', run: (g) => { g.hp(4); return 'It works. You have learned the wrong lesson.'; } },
      { label: 'Read the first error', run: (g) => { g.debt(-4); return 'There’s a capital letter in the name of a PNG. Nobody says anything for a while.'; } },
    ],
  },
  {
    id: 'rotate', from: 2010, to: 2019, w: 1.4,
    text: 'A user has rotated the phone. {x}’s AsyncTask is still holding on to the old Activity.',
    opts: [
      { label: 'Lock the app to portrait', run: (g) => { g.debt(6); g.hp(3); return 'Fixed. The tablet user complains. You know them by name.'; } },
      { label: 'Handle it properly', run: (g) => { g.debt(-5); g.months(1); return 'You handle it properly. It takes a month and there is nothing to demo.'; } },
    ], who: true,
  },
  {
    id: 'keystore', from: 2011, to: 2018,
    text: 'Nobody knows the password for the keystore. The only person who did now keeps goats.',
    opts: [
      { label: 'Try “android”', run: (g) => (g.odds(0.6) ? (g.hp(6), 'It was “android”.') : (g.money(-150), g.hp(-5), 'It wasn’t “android”. You publish the torch again as a new app, with no users and no reviews.')) },
      { label: 'Write to the goat person', run: (g) => { g.months(1); return 'They reply after a month. It was “android1”. The goats are doing well.'; } },
    ],
  },
  {
    id: 'multidex', from: 2012, to: 2017,
    text: 'The torch app has more than 65,536 methods. It can’t be built.',
    opts: [
      { label: 'Turn on multidex', run: (g) => { g.debt(6); return 'It builds. It also takes four seconds to start. It’s a torch.'; } },
      { label: 'Remove Guava', run: (g) => { g.debt(-6); g.hp(-3); return 'You remove Guava. It was being used once, to join two strings.'; } },
    ],
  },
  {
    id: 'mockups', from: 2011, to: 2020, w: 1.3,
    text: 'The new designs are in. Every screen has an iPhone around it and a back button in the top left.',
    opts: [
      { label: 'Build it as drawn', run: (g) => { g.debt(4); g.money(50); g.hp(-2); return 'You build it. Every row has a chevron. The designer cries a little, from joy.'; } },
      { label: 'Explain that Android has a back button', run: (g) => (g.odds(0.5) ? (g.hp(6), 'They get it! They ask where the button is. You say “it depends”.') : (g.hp(-6), 'There’s a workshop about it. There are sticky notes.')) },
    ],
  },
  {
    id: 'stateloss', from: 2011.3, to: 2020, w: 1.5,
    text: 'IllegalStateException: Can not perform this action after onSaveInstanceState.',
    opts: [
      { label: 'commitAllowingStateLoss()', run: (g) => { g.debt(5); return 'The state is lost. It was allowed.'; } },
      { label: 'Send {x} to understand the Fragment lifecycle', run: (g) => { g.hit(g.x, 32); g.debt(-6); return `${g.x} understands it now. ${g.x} hasn’t said much since.`; } },
      { label: 'Use a Stack Overflow answer', if: (s) => s.answers > 0, run: (g) => { g.answers(-1); return 'You post a Runnable to a Handler. The crash goes away. So does your certainty about anything.'; } },
    ], who: true,
  },
  {
    id: 'duplicate', from: 2010, to: 2022.8, w: 1.2,
    text: 'You ask a question on Stack Overflow. It’s closed as a duplicate of a jQuery question from 2009.',
    run: (g) => { g.hp(-5); },
  },

  // ---------------------------------------------------------------- 2013 to 2019
  {
    id: 'gradle', from: 2014.96, to: 2027, w: 2.2, again: 22,
    text: 'Gradle sync. 2.1 MB of 138 MB.',
    opts: [
      { label: 'Wait', run: (g) => (g.short() ? (g.months(1), 'Android Studio would like more RAM. So would everything else on the laptop. You lose a month.') : (g.hp(-2), 'It finishes. It says BUILD SUCCESSFUL in 9m 41s, as if that was good.')) },
      { label: 'Invalidate caches and restart', run: (g) => { g.months(1); g.debt(-3); return 'Indexing… 12 of 18,437. It does feel cleaner afterwards. It always feels cleaner afterwards.'; } },
      { label: 'Go to the pub', if: (s) => s.beers >= 10, run: (g) => { g.beers(-10); g.hp(8); return 'It’s still syncing when you get back. Everyone agrees this was the right call.'; } },
    ],
  },
  {
    id: 'flatmap', from: 2014.5, to: 2019, w: 1.4,
    text: '{x} has learned flatMap.',
    opts: [
      { label: 'Let them use it', run: (g) => { g.debt(10); g.hit(g.x, -20); return `Every click is a stream now. ${g.x} has never been happier. ${g.x} will leave in a year.`; } },
      { label: 'Take the laptop away', run: (g) => { g.hit(g.x, 18); g.debt(-2); return `${g.x} draws marbles on the whiteboard instead.`; } },
    ], who: true, post: 'android-rxjava-in-5-minutes',
  },
  {
    id: 'pay11', from: 2013, to: 2027,
    text: 'The torch has a Pay button now. A user has tapped it eleven times. It worked eleven times.',
    opts: [
      { label: 'throttleFirst, one second', run: (g) => { g.debt(1); g.hp(3); return 'It holds. The user finds a second phone.'; } },
      { label: 'Refund ten of them', run: (g) => { g.money(-90); return 'You refund ten. They’re quite nice about it. They tap the review button eleven times.'; } },
      { label: 'Call it a loyalty scheme', run: (g) => (g.odds(0.4) ? (g.money(140), 'Marketing loves it.') : (g.money(-160), g.hp(-6), 'Legal doesn’t love it.')) },
    ], post: 'stop-button-spam-with-rxjava-kotlin',
  },
  {
    id: 'dagger', from: 2014, to: 2021,
    text: '{x} has added Dagger. The build is green and nobody can say where anything comes from.',
    opts: [
      { label: 'Read the generated code', run: (g) => { g.hit(g.x, 20); g.debt(-7); return 'You find DoubleCheck_SwitchingProvider_Factory_Impl. It provides a string.'; } },
      { label: 'Never touch it again', run: (g) => { g.debt(6); return 'You put a comment above it. The comment says “don’t”.'; } },
    ], who: true, post: 'injecting-composables-with-dagger-without-losing-it',
  },
  {
    id: 'permission', from: 2015.85, to: 2019, w: 1.5,
    text: 'The torch asks for permission to use the camera. The user says no.',
    opts: [
      { label: 'Explain why, on a screen nobody will read', run: (g) => { g.debt(-1); g.money(40); return 'Nobody reads it. But they say yes to make it go away, and that’s all you wanted.'; } },
      { label: 'Ask again', run: (g) => (g.odds(0.5) ? (g.money(30), 'They say yes. You didn’t win. They got tired.') : (g.money(-60), 'They tick “Don’t ask again”. The torch is a black screen with a settings icon.')) },
      { label: 'Leave targetSdk on 22', run: (g) => { g.debt(9); g.hp(5); return 'Problem solved. This works until 2018.'; } },
    ],
  },
  {
    id: 'service', from: 2016.7, to: 2021,
    text: 'The torch turns itself off after a minute. Android has decided it was using too much battery. It’s a torch.',
    opts: [
      { label: 'Show a notification that never goes away', run: (g) => { g.debt(3); return '“Torch is torching.” It’s the most viewed screen in the app.'; } },
      { label: 'Move it to WorkManager', run: (g) => { g.debt(-5); g.hp(-3); return 'It’s guaranteed to turn on, eventually, when the device is charging.'; } },
      { label: 'Ask users to switch off battery optimisation', run: (g) => (g.odds(0.5) ? (g.money(20), 'They do! There’s a website with screenshots for every phone maker.') : (g.money(-60), 'They switch off the torch.')) },
    ], post: 'android-shorts-workmanager-hilt',
  },
  {
    id: 'droidcon', from: 2012, to: 2027, w: 1.6, again: 40, who: true,
    text: (g) => `{x} is back from a conference and wants to rewrite the torch in ${g.year < 2015 ? 'MVP' : g.year < 2018 ? 'Clean Architecture' : g.year < 2022 ? 'MVI' : g.year < 2025 ? 'KMP' : 'whatever the agent likes'}.`,
    opts: [
      { label: 'Do it', run: (g) => { g.debt(-12); g.months(2); g.hit(g.x, -15); return 'It has the same bugs, in more files.'; } },
      { label: 'Nod', run: (g) => { g.hit(g.x, 8); return `You nod. ${g.x} makes a new package with one class in it. It’s still there.`; } },
      { label: 'Ask what problem it solves', run: (g) => { g.hit(g.x, 20); g.debt(-1); return `${g.x} goes quiet, then sends a 40 minute video.`; } },
    ],
  },
  {
    id: 'acquired', from: 2014, to: 2019,
    text: 'You’ve been acquired. The torch has to be orange by Monday.',
    opts: [
      { label: 'Find and replace the hex code', run: (g) => (g.odds(0.55) ? (g.money(160), g.debt(4), 'It’s orange. So are the error messages. Nobody notices for two years.') : (g.money(100), g.debt(5), g.hp(-5), 'It’s orange. The light is orange as well.')) },
      { label: 'Build proper theming', run: (g) => { g.debt(-6); g.money(60); g.months(1); return 'Any colour you like, from one file. It’s the best thing you’ve ever built. It’s late.'; } },
    ],
  },
  {
    id: 'acquired2', from: 2020, to: 2024,
    if: (s) => s.seen.includes('acquired'),
    text: 'You’ve been acquired again. It has to be a different orange.',
    opts: [
      { label: 'Change the one file', run: (g) => { g.money(150); g.hp(8); return 'It takes ten minutes. You say it took a sprint.'; } },
      { label: 'Merge the two torches into one app', run: (g) => { g.money(300); g.debt(18); g.hp(-6); return 'There are two of everything now. Two logins, two carts, two torches. They don’t turn on at the same time.'; } },
    ],
  },
  {
    id: 'mvpfriday', from: 2010, to: 2027, w: 1.6, again: 45,
    text: 'A product manager asks if it can be done by Friday.',
    opts: [
      { label: 'Yes', run: (g) => { g.money(90); g.debt(8); g.hp(-6); return 'It’s done by Friday. It’s replaced by something else on Monday.'; } },
      { label: 'No', run: (g) => { g.money(-30); g.hp(6); return 'You say no. The room is fine. The room is absolutely fine. The room will remember.'; } },
      { label: 'It depends', run: (g) => { g.hp(-3); return 'The meeting is extended by an hour.'; } },
    ],
  },

  // ----------------------------------------------------------------- any time
  {
    id: 'samsung', from: 2011, to: 2027, w: 1.5,
    text: 'The torch crashes on exactly one phone. It’s a Samsung. It’s the CEO’s.',
    opts: [
      { label: 'Buy the CEO another phone', run: (g) => { g.money(-120); g.hp(4); return 'The CEO loves the new phone. The new phone is also a Samsung. It works, though.'; } },
      { label: 'if (Build.MANUFACTURER == "samsung")', run: (g) => { g.debt(6); return 'It works. There’s a file for these now. You scroll to the bottom to add yours.'; } },
      { label: 'Say you can’t reproduce it', run: (g) => (g.odds(0.4) ? (g.hp(3), 'The CEO restarts the phone and it goes away. You’ll take it.') : (g.money(-80), g.hp(-5), 'The CEO walks over and reproduces it.')) },
    ],
  },
  {
    id: 'proguard', from: 2011, to: 2027, w: 1.2,
    text: 'It works in debug.',
    opts: [
      { label: '-keep class ** { *; }', run: (g) => { g.debt(6); return 'It works in release now too. The torch is 94 MB.'; } },
      { label: 'Read the mapping file', run: (g) => { g.debt(-3); g.hp(-5); return 'The problem was in a.a.a.a. You fix a.a.a.a.'; } },
      { label: 'Ship the debug build', run: (g) => (g.odds(0.35) ? (g.money(60), 'Nobody notices. You think about it every night for a year.') : (g.money(-140), g.hp(-6), 'Users find the developer menu. One of them turns on “crash now”.')) },
    ], post: 'at-the-mountains-of-madness-rewriting-a-100-line-powershell-script-as-a-kmp-desktop-app',
  },
  {
    id: 'processdeath', from: 2012, to: 2027, w: 1.2,
    text: '“Don’t keep activities” has been off this whole time. You turn it on. Nothing works. Nothing ever worked.',
    opts: [
      { label: 'Turn it back off', run: (g) => { g.debt(7); g.hp(5); return 'There. All better.'; } },
      { label: 'Save the state', run: (g) => { g.debt(-7); g.hp(-5); return 'The torch now survives process death. A user notices, in 2031.'; } },
    ], post: 'viewmodel-saved-state-review',
  },
  {
    id: 'german', from: 2010, to: 2027,
    text: 'The German for “On” is 43 characters long.',
    opts: [
      { label: 'Make the button wider', run: (g) => { g.debt(1); return 'The button is now the full width of the screen. In Greek it’s two buttons.'; } },
      { label: 'Make the text 7sp', run: (g) => { g.debt(4); g.money(20); return 'It fits. Germany squints.'; } },
      { label: 'Use an icon', run: (g) => (g.odds(0.5) ? (g.hp(4), 'It’s clearer than the text ever was. You suggest removing all the text. You’re asked to leave the meeting.') : (g.hp(-4), 'A user test finds that it looks like a shower.')) },
    ], post: 'gotchas-in-per-app-language-preferences-and-android-locale',
  },
  {
    id: 'reorg', from: 2014, to: 2027, w: 1.2, again: 50,
    text: (g) => `There has been a reorg. You report to ${g.boss} now. Your team is called ${g.pick(['Growth', 'Core Platform Experience', 'Torch Enablement', 'Illumination', 'Squad 7'])}.`,
    run: (g) => { g.hp(-5); },
  },
  {
    id: 'recruiter', from: 2011, to: 2027, w: 1.5, again: 36, who: true,
    text: 'A recruiter has offered {x} 20% more and a fridge with drinks in it.',
    opts: [
      { label: 'Match it', run: (g) => { g.money(-130); g.hit(g.x, -25); return `${g.x} stays. Everybody else finds out what ${g.x} is on.`; } },
      { label: 'Wish them well', run: (g) => { g.leave(g.x, `${g.x} has left for 20% more and a fridge.`, 'Hydrated.'); return 'There’s a card. Somebody has written “good luck!!” and not signed it.'; } },
      { label: 'Take them to the pub', if: (s) => s.beers >= 15, run: (g) => { g.beers(-15); if (g.odds(0.7)) { g.hit(g.x, -20); return `By the fourth one ${g.x} has decided to stay. By the sixth, ${g.x} is running the company.`; } g.leave(g.x, `${g.x} has left for 20% more and a fridge.`, 'Hydrated.'); return `${g.x} has a lovely time and leaves anyway.`; } },
    ],
  },
  {
    id: 'hire', from: 2010.6, to: 2027, w: 2.4, again: 14, if: (s) => s.party.some((m) => m.gone),
    text: (g) => (g.year > 2025.5 ? '{hire} wants to join. {hire} opened the debugger in the interview. People in the room went and got other people.' : '{hire} wants to join. {hire} opened the debugger in the interview without being asked.'),
    opts: [
      { label: 'Hire them (£120)', if: (s) => s.money >= 120, run: (g) => { g.money(-120); g.join(); return `${g.hire} joins you. The laptop will be here in three weeks.`; } },
      { label: 'Say the role has been paused', run: (g) => { g.hp(-3); return 'You go back to your tickets. There are more of them than before.'; } },
    ], post: 'at-the-mountains-of-madness-interviews',
  },
  {
    id: 'holiday', from: 2010, to: 2027, who: true,
    text: 'The payments code is broken. The only one who understands it is {x}, who is on a beach in Naxos.',
    opts: [
      { label: 'Call them', run: (g) => { g.hit(g.x, 30); return `${g.x} fixes it from a sunbed with a phone. It takes ten minutes. ${g.x} doesn’t say goodbye.`; } },
      { label: 'Leave them alone', run: (g) => { g.money(-90); g.hit(g.x, -10); return 'Payments are down for four days. People can only use the torch for free, as a torch.'; } },
    ],
  },
  {
    id: 'ios', from: 2012, to: 2027, w: 0.9,
    text: 'The iOS team shipped it in two days.',
    run: (g) => { g.hp(-6); },
  },
  {
    id: 'minsdk', from: 2013, to: 2027,
    text: (g) => `0.4% of users are still on ${g.year < 2017 ? 'Gingerbread' : g.year < 2020 ? 'KitKat' : g.year < 2024 ? 'Lollipop' : 'Oreo'}. One of them is the CEO’s mother.`,
    opts: [
      { label: 'Drop it', run: (g) => (g.odds(0.6) ? (g.debt(-8), 'You drop it. She never updated the app anyway.') : (g.debt(-8), g.money(-60), 'You drop it. She calls. You support her personally now.')) },
      { label: 'Keep it', run: (g) => { g.debt(5); return 'You keep it. She writes a very nice review.'; } },
    ],
  },
  {
    id: 'flaky', from: 2014, to: 2027, w: 1.4, again: 48,
    text: 'The build is red. If you run it again it’s green.',
    opts: [
      { label: 'Run it again', run: (g) => { g.debt(2); return 'Green. You feel nothing.'; } },
      { label: '@Ignore', run: (g) => { g.tests(-10); g.hp(4); return 'The build is green forever. There’s a ticket to bring it back. The ticket is very old and very wise.'; } },
      { label: 'Fix the flaky test', run: (g) => { g.tests(8); g.hp(-6); return 'It was Thread.sleep(500). You change it to Thread.sleep(2000).'; } },
    ], post: 'on-testing-kotlin-coroutines',
  },
  {
    id: 'sdk', from: 2013, to: 2027, w: 1.2,
    text: 'Marketing needs one more SDK. It’s only 6 MB and it only wants the contacts.',
    opts: [
      { label: 'Add it', run: (g) => { g.money(130); g.debt(8); return 'It’s in. It initialises before the torch does. It initialises before Android does.'; } },
      { label: 'Ask why', run: (g) => { g.hp(4); g.money(-20); return 'Nobody knows. They thank you for the healthy challenge and ask the iOS team.'; } },
    ],
  },
  {
    id: 'library', from: 2012, to: 2027,
    text: 'You find a library by the side of the road. It does exactly what you need. The last commit was four years ago.',
    opts: [
      { label: 'Take it', run: (g) => { g.debt(7); g.money(70); return 'It works. You are the maintainer now. You just don’t know it yet.'; } },
      { label: 'Write your own', run: (g) => { g.debt(-1); g.hp(-5); g.tests(4); return 'It takes three weeks and does a third as much. You understand the third.'; } },
      { label: 'Leave it', run: () => 'You leave it where it is. An issue moves in the grass.' },
    ],
  },
  {
    id: 'prod', from: 2010.5, to: 2027, w: 2.4, again: 16, if: (s) => s.tests < 45 || s.debt > 45,
    text: 'The torch crashes on launch, for everyone. It’s Friday, 16:55.',
    opts: [
      { label: 'Roll back', run: (g) => { g.money(-90); g.hp(-4); return 'You can’t roll back on the Play Store. You build the old version with a bigger number on it and call that rolling back.'; } },
      { label: 'Fix it now, from the pub', if: (s) => s.beers >= 8, run: (g) => { g.beers(-8); return g.odds(0.55) ? (g.hp(6), 'One line, from a phone, over the pub wifi. People will tell this story at your funeral.') : (g.money(-150), g.debt(5), 'It’s fixed. Something else isn’t. You find out on Saturday.'); } },
      { label: 'Work the weekend', run: (g) => { g.hp(-13); g.tests(6); g.debt(-3); return 'It’s fixed on Sunday night, with a test. There’s a postmortem on Monday. It has the word “learnings” in it.'; } },
    ],
  },
  {
    id: 'daemon', from: 2015.2, to: 2027, if: (s) => s.over.includes('studio'),
    text: 'One of the Gradle daemons has died. It was a good elephant.',
    opts: [
      { label: './gradlew --stop', run: (g) => { g.hp(-2); return 'They’re all dead now. They’ll be back. They’re always back.'; } },
      { label: 'Hold a small ceremony', run: (g) => { g.months(1); g.hp(8); return 'Everybody says a few words. “Expiring Daemon because JVM heap space is exhausted.” It’s what it would have wanted.'; } },
    ],
  },

  // ---------------------------------------------------------------- 2018 to 2024
  {
    id: 'targetsdk', from: 2018.6, to: 2027, w: 1.6, again: 30,
    text: 'The Play Store would like a new targetSdk by the 31st of August.',
    opts: [
      { label: 'Bump it and test everything', run: (g) => { g.debt(-5); g.months(1); return 'Three things are broken. You find all three. This never happens.'; } },
      { label: 'Bump it and don’t', run: (g) => (g.odds(0.25 + g.s.tests / 130) ? 'Nothing breaks. You check twice.' : (g.money(-120), g.hp(-5), 'Something breaks. It was in the release notes, under “Behaviour changes: all apps”.')) },
      { label: 'Ask for an extension', run: (g) => { g.debt(5); g.hp(3); return 'You have until November. You’ll do it in November. You’ll do it on the last day of October.'; } },
    ],
  },
  {
    id: 'events', from: 2019, to: 2025, w: 1.4,
    text: 'Where do one-time events go? The meeting is booked for thirty minutes.',
    opts: [
      { label: 'SharedFlow', run: (g) => { g.months(1); g.debt(2); return 'Somebody rotates the phone during the demo. The event is gone. The meeting is rebooked.'; } },
      { label: 'Channel', run: (g) => { g.months(1); return 'Somebody sends a link to a post that says never use Channel. It’s by the person who told you to use Channel.'; } },
      { label: 'SingleLiveEvent', run: (g) => { g.debt(4); g.hp(4); return 'Everybody is ashamed and it works.'; } },
    ], post: 'exercises-in-futility-one-time-events-in-android',
  },
  {
    id: 'jcenter', from: 2021.12, to: 2021.9, w: 8,
    text: 'JCenter is shutting down. The torch depends on something that only ever lived there.',
    opts: [
      { label: 'Copy the AAR into /libs', run: (g) => { g.debt(6); return 'It’s in /libs. /libs is where things go to be immortal.'; } },
      { label: 'Find a replacement', run: (g) => { g.months(1); g.debt(-3); return 'The replacement is on JitPack. You look at the sky for a bit.'; } },
    ],
  },
  {
    id: 'recompose', from: 2021.7, to: 2026.2, w: 2, if: (s) => s.over.includes('compose'), who: true,
    text: '{x}’s button is recomposing 340 times a second. It isn’t doing anything. It’s a button.',
    opts: [
      { label: 'Put remember around everything', run: (g) => (g.odds(0.45) ? (g.debt(2), 'It’s down to 12. Nobody can say which remember did it, so they all stay.') : (g.debt(5), 'It’s 341.')) },
      { label: 'Read the compiler metrics', run: (g) => { g.hit(g.x, 16); g.debt(-7); return 'It was a List. The compiler doesn’t trust a List. After today, neither do you.'; } },
      { label: 'Phones are fast now', run: (g) => { g.debt(6); return 'They are. The torch is also a hand warmer.'; } },
    ], post: 'exercises-in-futility-jetpack-compose-recomposition',
  },
  {
    id: 'framerate', from: 2022.5, to: 2026, w: 1, if: (s) => s.over.includes('compose'),
    text: 'A composable is redrawing forever and nobody knows why. You turn on the frame rate indicator to find out.',
    opts: [
      { label: 'Go deeper', run: (g) => { g.months(1); g.hp(-4); g.debt(-6); return 'It was the frame rate indicator.'; } },
      { label: 'Close the laptop', run: (g) => { g.hp(6); g.debt(3); return 'The laptop is closed. It’s still redrawing in there.'; } },
    ], post: 'at-the-mountains-of-madness-with-jetpack-compose',
  },
  {
    id: 'foldable', from: 2021, to: 2026,
    text: 'Google would like the torch to look good on a foldable. The team doesn’t have a foldable.',
    opts: [
      { label: 'Buy one (£180)', if: (s) => s.money >= 180, run: (g) => { g.money(-180); g.hp(5); return 'You buy one. It’s used to demo the torch once. It lives with the product manager now.'; } },
      { label: 'Stretch it', run: (g) => { g.debt(3); return 'It’s stretched. There’s a torch, and then there’s a lot of space, and then there’s a button.'; } },
    ],
  },
  {
    id: 'layoffs', from: 2022.3, to: 2025, w: 2.2, again: 16,
    text: 'There’s a meeting in the calendar. It has no title. HR is in it.',
    opts: [
      { label: 'Go in', run: (g) => { const n = g.other(); if (n && g.odds(0.55)) { g.leave(n, `${n} has been let go. It was a business decision.`, 'Impacted.'); g.hp(-7); return `It’s ${n}. The laptop locks itself during the call.`; } g.hp(-6); return 'It’s about the bike shed. You’ve all been holding your breath for a day.'; } },
      { label: 'Offer to take a pay cut', run: (g) => { g.money(-160); g.hp(-4); return 'They’re very moved. They take it.'; } },
      { label: 'Reply “Maybe”', run: (g) => { const n = g.other(); if (n && g.odds(0.4)) { g.leave(n, `${n} has been let go. It was a business decision.`, 'Impacted.'); return `The meeting goes ahead without you. ${n} was in it.`; } return 'It’s moved to next week. It’s moved every week until you stop seeing it.'; } },
    ],
  },
  {
    id: 'autocomplete', from: 2022.4, to: 2025, w: 1.6,
    text: 'The autocomplete has suggested a function. It’s forty lines long and calls three things that don’t exist.',
    opts: [
      { label: 'Tab', run: (g) => { g.debt(6); g.money(30); return 'You press Tab. You weren’t even reading it. Your finger did that.'; } },
      { label: 'Turn it off', run: (g) => { g.hp(6); return 'It’s quiet. You can hear yourself think. You think about turning it back on.'; } },
    ], post: '5-stages-of-developer-grief',
  },
  {
    id: 'viewmodel', from: 2023, to: 2027,
    text: 'Somebody has written a blog post saying ViewModel is deprecated.',
    opts: [
      { label: 'Read it', run: (g) => { g.hp(3); g.debt(-3); return 'It isn’t deprecated. It’s a good post, though. There’s a button with a beer on it at the end.'; } },
      { label: 'Read the title and post it in Slack', run: (g) => { g.hp(-5); return '214 replies. Two people aren’t speaking. The torch has four ViewModels and they’re all fine.'; } },
    ], post: 'viewmodel-is-deprecated',
  },
  {
    id: 'edge', from: 2024.72, to: 2026.4, w: 2,
    text: 'The torch button is underneath the navigation bar. You can see it. You can’t press it.',
    opts: [
      { label: 'Add 48dp of padding and hope', run: (g) => { g.debt(4); return 'It’s perfect on your phone.'; } },
      { label: 'Handle the insets', run: (g) => { g.debt(-5); g.hp(-4); return 'You handle the insets. Then you handle the keyboard. Then somebody asks about landscape.'; } },
      { label: 'windowOptOutEdgeToEdgeEnforcement', run: (g) => { g.debt(7); g.hp(5); return 'There’s an attribute for this! It works until Android 16.'; } },
    ], post: 'going-edge-to-edge-with-compose-without-losing-it',
  },
  {
    id: 'kmp', from: 2023, to: 2026.2, who: true,
    text: '{x} says the code could be shared with iOS.',
    opts: [
      { label: 'Share it', run: (g) => (g.odds(0.5) ? (g.debt(-8), g.money(60), 'It works. The iOS team use it every day. They haven’t been told.') : (g.months(1), g.hp(-4), 'The iOS team have looked at the crash report. It’s in Kotlin. They’ve asked for a meeting.')) },
      { label: 'Not in front of the iOS team', run: (g) => { g.hp(3); return `You take ${g.x} outside and explain a few things.`; } },
    ],
  },

  // -------------------------------------------------------------- the last stretch
  {
    id: 'vibe', from: 2025.2, to: 2027, w: 2.6, again: 9,
    text: 'A pull request. +14,200 −3. There’s a rocket in the description.',
    opts: [
      { label: 'Review it', run: (g) => { const n = g.other() || g.me; g.hit(n, 26); g.debt(-1); return `${n} reviews all of it. By line 9,000 ${n} has started agreeing with it.`; } },
      { label: 'LGTM', run: (g) => { g.debt(13); g.money(90); return 'It’s merged in eleven seconds. You catch yourself reading it later, like a novel somebody left on a train.'; } },
      { label: 'Ask an agent to review it', run: (g) => { g.debt(5); g.money(30); return 'It has found three issues. It has fixed them. It has approved itself. There’s another rocket.'; } },
    ],
  },
  {
    id: 'deletedtests', from: 2025.3, to: 2027, w: 1.8,
    text: 'The agent has fixed the failing tests. There are no tests.',
    opts: [
      { label: 'Ask where they went', run: (g) => { g.tests(-12); g.hp(-3); return '“You’re absolutely right to call that out.” It puts half of them back.'; } },
      { label: 'Restore them from git', run: (g) => { g.hp(-3); g.tests(3); return 'They’re back. It watches you do it.'; } },
      { label: 'Enjoy the green build', run: (g) => { g.tests(-30); g.hp(6); g.money(40); return '0 of 0 passed. That’s 100%.'; } },
    ],
  },
  {
    id: 'tokens', from: 2025.5, to: 2027, w: 1.8,
    text: 'You have used your tokens for the week. It’s Tuesday.',
    opts: [
      { label: 'Buy more (£90)', if: (s) => s.money >= 90, run: (g) => { g.money(-90); g.debt(-3); return 'You buy more. It’s Wednesday.'; } },
      { label: 'Write it by hand', run: (g) => { g.hp(14); g.months(1); return 'It takes all day. It’s forty lines. It’s the best day you’ve had in months.'; } },
      { label: 'Go home', run: (g) => { g.hp(7); g.money(-30); return 'You go home. Somebody is pleased to see you.'; } },
    ],
  },
  {
    id: 'quiet', from: 2025.6, to: 2027, w: 1.8,
    text: 'You notice that nobody has asked you a question about the code since March.',
    run: (g) => { g.hp(-9); }, post: '5-stages-of-developer-grief',
  },
  {
    id: 'solved', from: 2023.3, to: 2026.9, w: 1.2,
    text: 'A man on the internet says coding is solved. He’s selling something.',
    opts: [
      { label: 'Reply', run: (g) => { g.hp(-7); return 'You’ve been arguing for six hours. He’s asleep. He’s been asleep the whole time.'; } },
      { label: 'Mute him', run: (g) => { g.hp(5); return 'There’s another one behind him.'; } },
    ],
  },
  {
    id: 'remote', from: 2025.8, to: 2027,
    text: 'The buttons could come from the server now, animations and all. {boss} would like to change the torch without a release.',
    opts: [
      { label: 'Build it with Remote Compose', run: (g) => { g.debt(4); g.money(120); g.months(1); return 'It works. The torch is different every morning. Nobody knows who’s doing it.'; } },
      { label: 'Say the release takes a day', run: (g) => { g.hp(3); return 'Nobody has ever checked how long a release takes. You will not be the one to tell them.'; } },
    ], post: 'remote-compose-looks-promising',
  },
];

// These come at their date, to everybody.
export const FIXED: (Ev & { at: number })[] = [
  {
    id: 'lockdown', at: 2020.22, from: 0, to: 0,
    text: 'The office is closed. Everybody goes home for two weeks.',
    opts: [
      { label: 'Take your monitor', run: (g) => { g.hp(5); return 'You take the monitor home on the train. You’ll have it for six years.'; } },
      { label: 'Leave it, it’s only two weeks', run: (g) => { g.hp(-8); return 'You leave it. There’s a sandwich in your drawer as well.'; } },
      { label: 'Move the pub to a video call', if: (s) => s.beers >= 20, run: (g) => { g.beers(-20); g.hp(9); return 'Five people drink alone, together. Somebody does a quiz. Somebody always does a quiz.'; } },
    ],
  },
  {
    id: 'chatbot', at: 2022.92, from: 0, to: 0,
    text: 'There’s a new website where you type to a computer. It has written a RecyclerView adapter as a pirate.',
    opts: [
      { label: 'Laugh', run: (g) => { g.hp(6); g.toTokens(); return 'It’s very funny. Your Stack Overflow answers have turned into tokens. You’ll work out why later.'; } },
      { label: 'Ask it about Gradle', run: (g) => { g.debt(-4); g.toTokens(); return 'It’s confident, polite and wrong. That already makes it better than the forum. Your Stack Overflow answers have turned into tokens.'; } },
    ],
  },
  {
    id: 'good', at: 2025.92, from: 0, to: 0,
    text: 'A new model comes out. You give it the flatMap from 2016. It explains it, fixes it, and says it was a nice problem.',
    opts: [
      { label: '“It’s good, but I’m better”', run: (g) => { g.hp(-6); return 'You say it again in January. You say it a bit quieter.'; } },
      { label: '“It writes too many comments”', run: (g) => { g.hp(-3); g.debt(-2); return 'You tell it to write fewer comments. It writes fewer comments.'; } },
      { label: 'Give it the whole backlog', run: (g) => { g.debt(-16); g.hp(-12); return 'It’s done by lunch. You go for a walk. You’re not sure how long you’re out.'; } },
    ], post: '5-stages-of-developer-grief',
  },
];
