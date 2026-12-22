// The words of The Android Trail: landmarks, rivers, events, what people say,
// how people leave. No logic here beyond what each choice does, through the
// `G` helpers in engine.ts. `{x}` is the developer the event picked, `{boss}`
// a manager. Years are decimals: 2014.9 is late November 2014.
import type { G, State } from './engine.ts';

export type Text = string | ((g: G) => string);
export interface Opt { label: Text; if?: (s: State) => boolean; run: (g: G) => string }
export interface Ev {
  id: string;
  from: number;
  to: number;
  w?: number; // weight against the others of its time, 1 by default
  again?: number; // may come back after this many months; once otherwise
  if?: (s: State) => boolean;
  who?: boolean; // needs a developer other than you
  text: Text;
  run?: (g: G) => string | void; // no choice to make
  opts?: Opt[];
  post?: string; // the post it comes from
}

// ---------------------------------------------------------------- setting out

export const JOBS = [
  { id: 'contractor', label: 'Be a contractor from London', money: 1600, mult: 1 },
  { id: 'corporate', label: 'Be a senior at a large company', money: 800, mult: 2 },
  { id: 'junior', label: 'Be a junior who read a blog post', money: 400, mult: 3 },
];

export const JOB_HELP =
  'Travelling to Acceptance isn’t easy! But if you’re a contractor, you’ll have more money for beers and tests than a senior or a junior. However, the harder you have to try, the more points you deserve! Therefore, the junior earns the most points and the contractor earns the least.';

export const NAMES = ['Dave', 'Priya', 'Nikos', 'Kasia', 'Olu', 'Mags', 'Sven', 'Joana', 'Tomek', 'Aisha', 'Bram', 'Lena', 'Yusuf', 'Fintan', 'Mei', 'Stavros'];
export const HIRES = ['Zoe', 'Karim', 'Ingrid', 'Paolo', 'Niamh', 'Teo', 'Hanna', 'Ravi', 'Elif', 'Jonas'];
export const BOSSES = ['Greg', 'Someone called Chad', 'A man from Deloitte', 'Marjolein', 'Your old intern'];

export const GOODS = [
  { id: 'beers', name: 'Beers', unit: 'crate of 24', price: 20, step: 24, max: 40, note: 'Five developers in the pub every Friday get through 20 a month.' },
  { id: 'tests', name: 'Unit tests', unit: '10% coverage', price: 50, step: 10, max: 10, note: 'They catch things. They also rot.' },
  { id: 'answers', name: 'Stack Overflow answers', unit: 'accepted answer', price: 20, step: 1, max: 12, note: 'For when something breaks and nobody knows why.' },
  { id: 'ram', name: 'RAM', unit: '8 GB', price: 70, step: 8, max: 12, note: 'Eclipse is happy with 4. That won’t last.' },
] as const;

// -------------------------------------------------------------------- scenery

export const WEATHER: { to: number; name: string; pay: number; hp: number }[] = [
  { to: 2013, name: 'Gold rush', pay: 1.25, hp: 0 },
  { to: 2017, name: 'Warm, venture capital', pay: 1.15, hp: 0 },
  { to: 2020.2, name: 'Mild', pay: 1, hp: 0 },
  { to: 2022.3, name: 'Indoors', pay: 1.15, hp: -0.3 },
  { to: 2024, name: 'Layoffs', pay: 0.75, hp: -0.6 },
  { to: 2026, name: 'Hype, heavy at times', pay: 0.9, hp: -0.3 },
  { to: 2100, name: 'Unrecognisable', pay: 0.9, hp: -0.4 },
];

export interface Landmark { id: string; at: number; name: string; text: string; shop?: boolean; post?: string }
export const LANDMARKS: Landmark[] = [
  { id: 'froyo', at: 2010.4, name: 'Froyo', text: 'The torch app is live. It has eleven users and a menu button.' },
  { id: 'gingerbread', at: 2010.95, name: 'Gingerbread', text: 'You will still be supporting this in 2017.', shop: true },
  { id: 'honeycomb', at: 2011.15, name: 'Honeycomb', text: 'It is only for tablets. It has something called Fragments. How bad can they be.' },
  { id: 'ics', at: 2011.8, name: 'Ice Cream Sandwich', text: 'Everything is blue now. The font is called Roboto. Some people are upset about the font.', shop: true },
  { id: 'jellybean', at: 2012.55, name: 'Jelly Bean', text: 'There is a project to make everything smooth. It is called Butter. The torch is one white screen and it drops frames.' },
  { id: 'kitkat', at: 2013.83, name: 'KitKat', text: 'It was going to be Key Lime Pie. Somebody made a phone call.', shop: true },
  { id: 'lollipop', at: 2014.85, name: 'Lollipop', text: 'Everything is made of paper now. The torch has a floating action button. Nobody knows what it should do.' },
  { id: 'marshmallow', at: 2015.8, name: 'Marshmallow', text: 'Apps have to ask before they use the camera. The torch is the camera.', shop: true },
  { id: 'nougat', at: 2016.65, name: 'Nougat', text: 'You can have two apps on screen at once. Nobody has ever done it on purpose.' },
  { id: 'oreo', at: 2017.65, name: 'Oreo', text: 'Notifications need channels. The torch has nine channels.', shop: true },
  { id: 'pie', at: 2018.6, name: 'Pie', text: 'This is the last dessert. Nobody tells you at the time.' },
  { id: 'ten', at: 2019.7, name: 'Android 10', text: 'There is a stone with a number on it. You wait for the dessert. There is no dessert.', shop: true },
  { id: 'twelve', at: 2021.8, name: 'Android 12', text: 'The colours come from the wallpaper. The designer sees a user’s torch, in mustard, and has to go for a walk.', shop: true },
  { id: 'fourteen', at: 2023.77, name: 'Android 14', text: 'Behind the stone somebody has written “Upside Down Cake”. They still have the desserts. They just stopped telling people.', shop: true },
  { id: 'fifteen', at: 2024.7, name: 'Android 15', text: 'Everything goes edge to edge, and this time they mean it.', post: 'going-edge-to-edge-with-compose-without-losing-it' },
  { id: 'sixteen', at: 2025.45, name: 'Android 16', text: 'Behind the stone it says “Baklava”. A Greek developer nearby is having the best day of their career.', shop: true, post: 'live-updates-and-progress-notifications-for-android-16-at-jet' },
  { id: 'seventeen', at: 2026.45, name: 'Android 17', text: 'The release notes are long. Your agent read them. It says you’re absolutely right.', shop: true },
];

export interface River {
  id: string; at: number; name: string; from: string; to: string; feet: number; text: string;
  ford: string; float: string; ferry: string; wait: string; stay: string; stayed: string;
  forded: string; floated: string; ferried: string; info: string; lost: string; post?: string;
}
export const RIVERS: River[] = [
  {
    id: 'studio', at: 2014.95, name: 'the Eclipse River', from: 'Eclipse', to: 'Android Studio', feet: 3.2,
    text: 'Android Studio 1.0 is on the other side. The ants won’t cross. There are elephants waiting on the far bank.',
    ford: 'delete the .project files and go', float: 'open it in both for a while', ferry: 'pay someone who has done it before', wait: 'see if 1.1 is better',
    stay: 'stay on Eclipse', stayed: 'You stay on Eclipse. It is what you know. The ants look relieved.',
    forded: 'You cross in one go. The project opens. It is indexing. It is still indexing.',
    floated: 'You make it over with both sets of build files. Nobody will ever delete the old ones.',
    ferried: 'The consultant gets you across, renames everything, and sends an invoice from a boat.',
    info: 'Fording is quick and leaves no debt behind, if the water is shallow. Floating is safer and you keep both build systems. The ferry costs money. The water is as deep as your tech debt.',
    lost: 'joined the Vim people',
  },
  {
    id: 'kotlin', at: 2017.4, name: 'the Kotlin River', from: 'Java', to: 'Kotlin', feet: 2.4,
    text: 'Google said the word Kotlin on a stage and the room stood up. Your 90,000 lines of Java did not.',
    ford: 'convert it all with the shortcut', float: 'only new files in Kotlin', ferry: 'send everyone on a course', wait: 'see if it catches on',
    stay: 'stay on Java', stayed: 'You stay on Java. Java 8 will do. Some of Java 8 will do.',
    forded: 'Every file is Kotlin. It has 4,112 exclamation marks. They come in pairs.',
    floated: 'You cross. Half the app is null-safe and the other half calls it.',
    ferried: 'Everybody comes back from the course using five scope functions in one line.',
    info: 'The shortcut really does convert everything. That is the problem with it.',
    lost: 'went back to write Java at a bank',
  },
  {
    id: 'androidx', at: 2018.75, name: 'the AndroidX Rapids', from: 'the support library', to: 'AndroidX', feet: 3.4,
    text: 'Every import has moved. There is a menu item that fixes all of them. You can hear it laughing.',
    ford: 'Refactor > Migrate to AndroidX', float: 'let Jetifier deal with it', ferry: 'pay for the week and lock the repo', wait: 'let someone else go first',
    stay: 'stay on 28.0.0', stayed: 'You stay on 28.0.0. There will be no 28.0.1.',
    forded: 'It touched 2,300 files. There are eleven merge conflicts and all of them are yours. You are across.',
    floated: 'Jetifier rewrites your libraries every single build. It will still be on in 2026.',
    ferried: 'The repo is locked for a week. It is the best week the team has had in years.',
    info: 'All open branches will be destroyed. People will say theirs was nearly done.',
    lost: 'was last seen resolving imports',
  },
  {
    id: 'coroutines', at: 2020.87, name: 'the Rx Falls', from: 'RxJava', to: 'coroutines', feet: 3.6,
    text: 'The torch is an Observable. The switch is a Subject. There is a flatMap in there from someone who left in 2016.',
    ford: 'rewrite every stream', float: 'bridge it with asFlow()', ferry: 'hire the person who wrote the flatMap', wait: 'see what StateFlow does',
    stay: 'stay on RxJava', stayed: 'You stay on RxJava. You have the marble diagrams. You are not giving up the marble diagrams.',
    forded: 'It’s all suspend functions now. You found the flatMap. It did nothing.',
    floated: 'There’s a kotlinx-coroutines-rx2 dependency now. It is temporary. It has a ticket.',
    ferried: 'They come back at four times the salary. They don’t remember what it does either.',
    info: 'The deepest one yet. Everybody who wrote it has left and everybody who left had a reason.',
    lost: 'is still subscribed to something, somewhere', post: 'stateflow-sharedflow-and-the-secret-bus',
  },
  {
    id: 'compose', at: 2021.58, name: 'the Compose Narrows', from: 'XML', to: 'Compose', feet: 3.4,
    text: 'You have 612 layout files. On the far side there are none, and people are arguing about where to put remember.',
    ford: 'rewrite the UI from scratch', float: 'put a ComposeView in the XML', ferry: 'pay for a design system first', wait: 'wait for LazyColumn to be fast',
    stay: 'stay on XML', stayed: 'You stay on XML. ConstraintLayout can do anything if you let it.',
    forded: 'All 612 are gone. The torch is one composable with nineteen parameters.',
    floated: 'There is a ComposeView in an XML in a Fragment in an Activity. You’re across.',
    ferried: 'You have a design system. It has fourteen kinds of button. The torch uses its own.',
    info: 'It’s worth it over there. The water has recomposition in it.',
    lost: 'went to do SwiftUI', post: 'exercises-in-futility-jetpack-compose-recomposition',
  },
  {
    id: 'agents', at: 2026.2, name: 'the Last River', from: 'writing code', to: 'whatever this is', feet: 2.6,
    text: 'You haven’t written code by hand for weeks. The elephants have stopped at the water. There are machines on the other side.',
    ford: 'hand over the keyboard', float: 'let it do the tests', ferry: 'buy everybody the expensive plan', wait: 'wait for the next model',
    stay: 'keep typing', stayed: 'You keep typing. It’s slower. You missed it.',
    forded: 'You hand over the keyboard. The far bank is quiet, and the backlog is empty by Tuesday.',
    floated: 'It writes the tests. They all pass. You decide not to think about that.',
    ferried: 'Everyone crosses on the expensive plan. Nobody hits the limit until Wednesday.',
    info: 'Nobody has a map of the far side. The next model comes out in a week, and there will be one the week after.',
    lost: 'has opened a bakery', post: '5-stages-of-developer-grief',
  },
];

// Things that stand by the road. They only pass by.
export const GRAVES: { at: number; name: string; years: string; line: string }[] = [
  { at: 2011.5, name: 'The menu button', years: '2008 - 2011', line: 'It had options.' },
  { at: 2014.45, name: 'Holo', years: '2011 - 2014', line: 'It was blue.' },
  { at: 2015.95, name: 'Eclipse ADT', years: '2009 - 2015', line: 'Not responding.' },
  { at: 2017.1, name: 'Gingerbread support', years: '2010 - 2017', line: 'One user left. They wrote in.' },
  { at: 2018.35, name: 'Loaders', years: '2011 - 2018', line: 'Nobody was sure.' },
  { at: 2019.3, name: 'Google+ sign-in', years: '2013 - 2019', line: 'Survived by its SDK.' },
  { at: 2020.65, name: 'AsyncTask', years: '2009 - 2020', line: 'It leaked.' },
  { at: 2021.05, name: 'Kotlin synthetics', years: '2015 - 2020', line: 'So convenient. So null.' },
  { at: 2021.15, name: 'JCenter', years: '2013 - 2021', line: 'Read only.' },
  { at: 2022.95, name: 'The ping pong table', years: '2014 - 2022', line: 'Cost centre.' },
  { at: 2023.6, name: 'Accompanist', years: '2020 - 2023', line: 'Absorbed.' },
  { at: 2024.2, name: 'kapt', years: '2015 - 2024', line: 'In maintenance mode, with the angels.' },
  { at: 2025.7, name: 'Stack Overflow', years: '2008 - 2025', line: 'Closed as duplicate.' },
];

// -------------------------------------------------------------------- people

export const TALK: { from: number; to: number; who: string; say: string }[] = [
  { from: 2010, to: 2012, who: 'A man with a Nexus One', say: 'Every app needs a menu button. Hardware. It will always be there.' },
  { from: 2010, to: 2013, who: 'A stranger at a meetup', say: 'I made £40,000 from a fart app. Do you know how to make a second one?' },
  { from: 2010, to: 2013, who: 'An iPhone user', say: 'Is that the one with the viruses?' },
  { from: 2011, to: 2014, who: 'A Google engineer', say: 'Fragments are going to make this much simpler.' },
  { from: 2012, to: 2015, who: 'A blogger', say: 'I have written the definitive post on singletons. I’ll write another one saying the opposite in March.' },
  { from: 2013, to: 2016, who: 'A startup founder', say: 'We’re like Uber, but for torches. Can you do it for equity?' },
  { from: 2014, to: 2017, who: 'A conference speaker', say: 'Put an interface in front of it. You never know when you’ll change your database.' },
  { from: 2014, to: 2018, who: 'A developer in a hoodie', say: 'I don’t use loops any more. Everything is a stream. My wife is a stream.' },
  { from: 2015, to: 2019, who: 'A senior', say: 'I know Dagger. I don’t know it right now. But I have known it.' },
  { from: 2017, to: 2019, who: 'A Kotlin developer', say: 'You could replace all of that with let.' },
  { from: 2017, to: 2020, who: 'A job advert', say: 'Five years of commercial Kotlin needed. It’s 2018.' },
  { from: 2018, to: 2021, who: 'A Flutter developer', say: 'Hot reload. That’s it. That’s the whole pitch. You’ll see.' },
  { from: 2018, to: 2022, who: 'An architect', say: 'We have a use case for getting the user. It’s called GetUserUseCase. It calls getUser.' },
  { from: 2020.2, to: 2022, who: 'A colleague', say: 'You’re on mute.' },
  { from: 2020.3, to: 2022.3, who: 'A recruiter', say: 'I came across your profile and was impressed by your experience with [SKILL].' },
  { from: 2021, to: 2024, who: 'A Compose developer', say: 'It isn’t slow. You’re running a debug build. Everybody is running a debug build.' },
  { from: 2022, to: 2024, who: 'A LinkedIn post', say: 'Today I was let go. Here’s what it taught me about B2B sales.' },
  { from: 2022, to: 2025, who: 'A staff engineer', say: 'I wrote a document this year.' },
  { from: 2023, to: 2025.5, who: 'A man in San Francisco', say: 'You have six months.' },
  { from: 2023.5, to: 2026, who: 'The same man in San Francisco', say: 'You have six months.' },
  { from: 2025, to: 2027, who: 'The man in San Francisco again', say: 'Six months. I mean it this time.' },
  { from: 2025, to: 2027, who: 'A product manager', say: 'I made a version of it over the weekend. Can you just put it in the app?' },
  { from: 2025.5, to: 2027, who: 'A junior', say: 'You wrote it by hand? All of it? Did it hurt?' },
  { from: 2025.8, to: 2027, who: 'An agent', say: 'Great question! You’ve put your finger on the core tension here.' },
  { from: 2010, to: 2027, who: 'The CEO', say: 'Why don’t we have what the iPhone has?' },
  { from: 2010, to: 2027, who: 'A user', say: 'I turned the phone off and now the torch is off as well. One star.' },
  { from: 2012, to: 2027, who: 'An interviewer', say: 'So, tell me about a time you had a conflict with a colleague. Take your time. I leave at five.' },
];

// What people come down with. `d` is how much morale it takes.
export const ILLS: { from: number; to: number; say: string; d: number }[] = [
  { from: 2010, to: 2015, say: '{x} has Eclipse.', d: 30 },
  { from: 2010, to: 2027, say: '{x} has a merge conflict.', d: 24 },
  { from: 2010, to: 2027, say: '{x} has imposter syndrome.', d: 32 },
  { from: 2010, to: 2027, say: '{x} has been put on the payments module.', d: 36 },
  { from: 2012, to: 2027, say: '{x} is on call.', d: 30 },
  { from: 2012, to: 2027, say: '{x} has four meetings about a meeting.', d: 26 },
  { from: 2011, to: 2020, say: '{x} has read the Fragment documentation.', d: 38 },
  { from: 2014, to: 2020, say: '{x} has RxJava.', d: 34 },
  { from: 2014.95, to: 2027, say: '{x} has Gradle sync.', d: 28 },
  { from: 2014, to: 2022, say: '{x} has Dagger.', d: 34 },
  { from: 2015, to: 2027, say: '{x} has been made Scrum Master.', d: 36 },
  { from: 2020.2, to: 2022, say: '{x} has been on video calls since eight.', d: 32 },
  { from: 2021.6, to: 2027, say: '{x} has unstable lambdas.', d: 26 },
  { from: 2022, to: 2027, say: '{x} has looked at LinkedIn.', d: 32 },
  { from: 2025, to: 2027, say: '{x} has reviewed nine pull requests by the same robot.', d: 38 },
  { from: 2025.8, to: 2027, say: '{x} has been told it’s a skill issue.', d: 30 },
  { from: 2010, to: 2027, say: '{x} has dysentery.', d: 40 },
];

export const EXITS: { from: number; to: number; say: string; line: string }[] = [
  { from: 2010, to: 2027, say: '{x} has become a product manager.', line: 'Circled back.' },
  { from: 2010, to: 2027, say: '{x} has gone to the iOS team.', line: 'Gone to a better place. They said so.' },
  { from: 2010, to: 2027, say: '{x} has bought a farm. An actual farm.', line: 'Works outdoors now.' },
  { from: 2010, to: 2027, say: '{x} has died of dysentery.', line: 'It really was dysentery.' },
  { from: 2012, to: 2027, say: '{x} has gone to lunch and not come back.', line: 'BRB.' },
  { from: 2012, to: 2027, say: '{x} has been promoted. You won’t see them again.', line: 'In a meeting.' },
  { from: 2014, to: 2027, say: '{x} has become an agile coach.', line: 'What went well?' },
  { from: 2015, to: 2027, say: '{x} died waiting for Gradle.', line: '2.1 MB of 138 MB.' },
  { from: 2016, to: 2021, say: '{x} has left to work on Fuchsia.', line: 'Any year now.' },
  { from: 2017.5, to: 2018.6, say: '{x} has left for a blockchain startup.', line: 'Held.' },
  { from: 2018.5, to: 2024, say: '{x} does Flutter now.', line: 'Hot reloaded.' },
  { from: 2021, to: 2022.4, say: '{x} sells pictures of monkeys now.', line: 'Not gonna make it.' },
  { from: 2022, to: 2027, say: '{x} writes Rust now and can’t be reached.', line: 'Memory safe.' },
  { from: 2023, to: 2027, say: '{x} has left for an AI startup. It’s a text box.', line: 'Raised at a valuation.' },
  { from: 2025.8, to: 2027, say: '{x} runs eleven agents from a phone on a beach. They don’t need you.', line: 'Rate limited.' },
];

export const PRAISE: { from: number; to: number; say: string; run: (g: G) => string | void }[] = [
  { from: 2010, to: 2027, say: 'Somebody has deleted 9,000 lines. Nothing broke.', run: (g) => { g.debt(-10); } },
  { from: 2010, to: 2027, say: 'You find a crate left over from the Christmas party.', run: (g) => { g.beers(24); } },
  { from: 2010, to: 2027, say: 'The build is four minutes faster. Nobody knows why. Nobody touches anything.', run: (g) => { g.hp(6); } },
  { from: 2010, to: 2027, say: 'An intern asks a good question. Everybody pretends they knew.', run: (g) => { g.hp(5); g.debt(-3); } },
  { from: 2011, to: 2027, say: 'Google features the torch on the Play Store. They used the wrong screenshot.', run: (g) => { g.money(180); g.hp(5); } },
  { from: 2012, to: 2027, say: 'There’s a meeting where somebody says “this could have been an email”, and it becomes an email.', run: (g) => { g.hp(9); } },
  { from: 2013, to: 2027, say: 'Five stars. “It is a torch.”', run: (g) => { g.hp(7); } },
  { from: 2014, to: 2027, say: 'The flaky test passes eleven times in a row. You take a photo of it.', run: (g) => { g.tests(6); } },
];
