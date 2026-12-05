import type { Mood } from "./mood.ts";
import type { SpotId } from "./spots.ts";

/**
 * What free agents say to each other: short written exchanges in which each line answers the one before it.
 * Plain data, so a new exchange is one more entry (Open/Closed), and a test checks every entry. Lines are in
 * the agents' plain, friendly voice, under 60 characters, never about real work, and cost 0 tokens.
 *
 * Line 1 is said by speaker A, line 2 by speaker B, line 3 by A again, and so on. `{a}` and `{b}` are the two
 * speakers' names.
 */

export type DayPart = "morning" | "lunch" | "afternoon" | "evening";

/** When an exchange fits. Every condition given must hold; a condition left out fits anything. */
export interface When {
  /** Where they are sitting. */
  readonly spot?: SpotId;
  readonly part?: DayPart;
  /** How speaker A feels. */
  readonly mood?: Mood;
  /** Speaker A's job, as the Team list shows it ("Reviewer"). */
  readonly job?: string;
  /** A handed work to B earlier today, so A can thank B. */
  readonly handoff?: true;
  /** A busy day (lots of work in the chat today) or a quiet one. */
  readonly day?: "busy" | "quiet";
}

export interface Exchange {
  /** Stable while the list's order stays, for the one-hour "already said" memory. */
  readonly id: string;
  readonly when: When;
  readonly lines: readonly string[];
}

/** A group of exchanges sharing one condition; ids are the group's name and a number ("cafe-3"). */
function group(name: string, when: When, all: readonly (readonly string[])[]): Exchange[] {
  return all.map((lines, i) => ({ id: `${name}-${String(i + 1)}`, when, lines }));
}

export const EXCHANGES: readonly Exchange[] = [
  ...group("cafe", { spot: "cafe" }, [
    ["Oat milk or regular today?", "Oat. I'm being good this week.", "It's Thursday. Good luck."],
    ["This coffee is doing its job.", "Which job? Waking me up or keeping me here?", "Both, ideally."],
    ["I think the machine likes you more.", "I say good morning to it. Try that."],
    ["Who keeps buying the vanilla syrup?", "Guilty.", "Buy the hazelnut next time and we're even."],
    ["Is this the strong blend?", "The strongest. Sip, don't gulp.", "Too late."],
    ["Want me to grab you a refill?", "Yes please, half a cup.", "Half a cup coming up."],
    ["Do you take sugar, {b}?", "Two. Don't tell anyone.", "Your secret is safe with me."],
    ["Best seat in the house, right here.", "You say that about every seat.", "And I'm right every time."],
    ["I could smell the beans from my desk.", "That's why I came over. Follow the smell."],
    ["Tea or coffee, {b}?", "Tea today. Coffee was yesterday's mistake.", "Ha, fair."],
    ["The milk frother is making that noise again.", "It's singing. Let it sing.", "It's screaming, {b}."],
    ["Did you try the new mugs?", "The big blue ones? Love them.", "They hold a whole day of coffee."],
    ["Quiet cup before the next thing?", "Exactly what I came for.", "Then I'll stop talking."],
    ["One more cup and I can hear colours.", "Maybe switch to water, {a}.", "Maybe. After this one."],
  ]),
  ...group("sofa", { spot: "sofa" }, [
    ["Scoot over, there's room for two.", "Only if you don't steal the blanket.", "No promises."],
    ["Are you napping, {b}?", "Resting my eyes. Totally different.", "Sure it is."],
    ["This sofa is the best hire we made.", "Better than some of us, honestly.", "Speak for yourself."],
    ["Five minutes and then back to it.", "That's what you said ten minutes ago."],
    ["The light in here is lovely today.", "It's why I come here. Sun on the cushions.", "Smart."],
    ["Did someone move the blanket?", "It's under you, {a}.", "Oh. So it is."],
    ["Wake me if anything exciting happens.", "Nothing exciting ever happens on this sofa.", "Perfect."],
    ["These cushions have seen things.", "Don't ask what. Just enjoy them."],
    ["How long have you been here, {b}?", "Long enough to know the sofa's moods.", "It has moods?"],
    ["I could stay here all afternoon.", "Same. Shall we?", "We shouldn't.", "We won't. Probably."],
    ["Feet up or feet down?", "Feet up, always.", "A person of taste."],
    ["Is that a new cushion?", "Pixel picked it. Very soft.", "Pixel has good taste."],
  ]),
  ...group("games", { spot: "games" }, [
    ["Best of three?", "Best of five. I need a warm-up.", "Fine. You're serving."],
    ["That serve was not fair.", "It was in! Just about.", "It touched the edge.", "That counts."],
    ["Your backhand got better.", "I've been practising at lunch.", "I knew something was up."],
    ["Loser buys the next coffee?", "Deal. Get your wallet ready.", "Big words, {b}."],
    ["Okay, okay, rematch.", "You said that last time.", "And this time I mean it."],
    ["Keep score, I'll lose track.", "Eight to three. To me.", "I'll keep score after all."],
    ["Nice shot. Annoying, but nice.", "I'll take that as a full compliment."],
    ["Doubles later with the others?", "Only if I'm on your side.", "Deal."],
    ["Where did the other ball go?", "Under the sofa, I think.", "Classic."],
    ["Want to try a trick shot?", "Go on then.", "Watch this.", "Well, the wall liked it."],
    ["That was a lucky point, {b}.", "Luck is just skill you didn't see.", "Ugh, fine."],
    ["Do you ever lose on purpose?", "Never. Do you ever win on purpose?", "Rude. Fair, but rude."],
  ]),
  ...group("park", { spot: "park" }, [
    ["The ducks are out today.", "The big one keeps looking at me.", "He wants your sandwich."],
    ["Fresh air beats a second coffee.", "Almost. Close second.", "I'll allow it."],
    ["Look how still the lake is.", "Like a mirror. Very calming.", "I needed this."],
    ["Someone should name that heron.", "Gerald.", "Gerald it is."],
    ["Shall we walk the long way back?", "Yes. My legs need it.", "Mine too."],
    ["It smells like rain, in a good way.", "That's my favourite smell.", "Mine is fresh bread."],
    ["This bench has the best view.", "Better than my desk, anyway.", "Low bar, {b}."],
    ["The trees changed colour this week.", "I noticed on the way in. So pretty."],
    ["Do you hear that bird?", "The one that sounds like a squeaky door?", "That's the one."],
    ["I'd work out here if I could.", "The ducks would want a job too.", "They'd be great testers."],
    ["How's your day going, {b}?", "Better now I'm outside.", "Same here."],
    ["Is that a dog by the lake?", "I think it's Pixel's friend.", "Pixel has friends?"],
  ]),
  ...group("lunch", { spot: "lunch" }, [
    ["What did you bring today?", "Leftover pasta. Again.", "Pasta is always a good answer."],
    ["Swap you half a sandwich?", "What's in it?", "Cheese and pickle.", "Deal."],
    ["Is there any hot sauce left?", "One bottle. Guard it with your life.", "I will."],
    ["That smells amazing, {b}.", "Homemade curry. Want a taste?", "Yes please."],
    ["Do you always order the same thing?", "Always. Why change a good thing?", "Fair point."],
    ["No talking about work at the table.", "Agreed. So, seen any good films?", "Funny you ask."],
    ["Saving dessert for later?", "I already ate it.", "Before lunch?", "Life is short."],
    ["Same time tomorrow?", "Same table, same time.", "It's a date."],
    ["Who made the soup?", "Me. Too much salt?", "Just right, actually."],
    ["Is that your third biscuit?", "Fourth. Who's counting?", "Clearly I am."],
    ["Pass the napkins, {b}?", "Here. You've got sauce on your chin.", "Thanks. Still there?"],
    ["What's the best lunch in town?", "The noodle place by the lake.", "Let's go Friday."],
  ]),
  ...group("worried", { mood: "worried" }, [
    ["I keep thinking I forgot something.", "You didn't. Breathe.", "Thanks, {b}. I needed that."],
    ["I'm a bit on edge today.", "Want to talk about it, or just sit?", "Just sit, please."],
    ["Do you ever worry you're too slow?", "All the time. You're not, though.", "That helps."],
    ["My mind won't switch off.", "Try counting the ducks. Works for me.", "Seven so far."],
  ]),
  ...group("focused", { mood: "focused" }, [
    ["My head's still half in the last task.", "Leave it at the door for ten minutes.", "Trying."],
    ["Give me a sec, still thinking.", "Take your time. I'll hold your cup.", "Thanks."],
    ["I just figured something out.", "On a break? Classic.", "Best ideas come here."],
  ]),
  ...group("proud", { mood: "proud" }, [
    ["That last bit went really well.", "I saw. Nice work, {a}.", "Thanks, {b}."],
    ["I'm pleased with how today's going.", "You should be. You've been busy.", "Good busy."],
    ["Can I brag for a second?", "One second. Go.", "Everything worked first time.", "Wow."],
  ]),
  ...group("tired", { mood: "tired" }, [
    ["I could use a long nap.", "The sofa's free.", "Don't tempt me."],
    ["Is it home time yet?", "Not quite. Nearly.", "Nearly is something."],
    ["My eyes are so heavy.", "Coffee or a walk?", "A walk. Coffee's not working."],
    ["I need a holiday.", "Where would you go?", "Somewhere with a hammock."],
  ]),
  ...group("hungry", { mood: "hungry" }, [
    ["Is anyone else starving?", "I've been thinking about lunch since nine.", "Same."],
    ["I can hear my stomach.", "So can I, {a}.", "Sorry."],
    ["Snacks. I need snacks.", "Top drawer in the café.", "You're a hero, {b}."],
  ]),
  ...group("bored", { mood: "bored" }, [
    ["Tell me something interesting.", "Ducks can sleep with one eye open.", "That's great."],
    ["Anything fun happening today?", "Ping-pong later, if you're brave.", "I'm in."],
    ["I need something new to do.", "New hires might need a hand.", "Good idea."],
  ]),
  ...group("happy", { mood: "happy" }, [
    ["What a nice day.", "You're in a good mood, {a}.", "Is it that obvious?"],
    ["Love this team, honestly.", "Aw. We love you too.", "Okay, that's enough feelings."],
    ["I'm in a really good mood.", "It's catching. Keep going.", "Happy to."],
  ]),
  ...group("morning", { part: "morning" }, [
    ["Morning! Sleep well?", "Like a log. You?", "Like a log that kept waking up."],
    ["First coffee of the day, the best one.", "The second is good too.", "Second is a bonus."],
    ["You're in early, {b}.", "Early bird. Don't tell anyone.", "Your secret's safe."],
  ]),
  ...group("midday", { part: "lunch" }, [
    ["Is it lunch already?", "Ten minutes ago.", "Then why am I still here?"],
    ["Lunch rush, here we go.", "Let's beat the queue.", "Race you."],
    ["Eating in or going out?", "In. It's busy out there.", "Same."],
  ]),
  ...group("afternoon", { part: "afternoon" }, [
    ["The afternoon slump is real.", "That's why I'm here.", "Same reason."],
    ["Halfway through the day already.", "Time flies when you're busy.", "Or on the sofa."],
    ["Is it too late for coffee?", "It's never too late.", "That's what I hoped."],
  ]),
  ...group("evening", { part: "evening" }, [
    ["Long day. Good day, though.", "One of the good ones.", "Agreed."],
    ["Almost time to head home.", "Any plans tonight?", "Sofa. A different sofa."],
    ["Who's turning the lights off?", "Last one out. As always.", "That's usually you, {b}."],
  ]),
  ...group("reviewer", { job: "Reviewer" }, [
    ["Even on a break I spot typos.", "On the menu?", "Three of them. I counted."],
    ["I read a lot today.", "Anything good?", "Some of it. Most of it, actually."],
  ]),
  ...group("builder", { job: "Builder" }, [
    ["I built a lot today.", "I can tell. You look happy.", "Tired happy."],
    ["Making things is the best part.", "You always say that.", "Because it's true."],
  ]),
  ...group("qa", { job: "QA tester" }, [
    ["I pressed every button today.", "Did any of them break?", "Just one. I found it."],
    ["I try everything twice.", "Even the coffee?", "Especially the coffee."],
  ]),
  ...group("spec", { job: "Spec writer" }, [
    ["I wrote so many words today.", "Good ones?", "Clear ones. That's better."],
  ]),
  ...group("ux", { job: "UX designer" }, [
    ["That chair is in the wrong place.", "Wrong how?", "Nobody can reach the window."],
    ["I moved one button a pixel.", "Just one?", "It made all the difference."],
  ]),
  ...group("release", { job: "Release keeper" }, [
    ["Everything's packed up and ready.", "You make it look easy.", "It's lots of lists."],
  ]),
  ...group("handoff", { handoff: true }, [
    ["Thanks for picking that up, {b}.", "Happy to. It was a good one.", "I owe you a coffee."],
    ["{b}, you saved my afternoon.", "All in a day's work.", "Still, thank you."],
    ["How did it go after I passed it on?", "Smoothly. You left it tidy.", "Good to hear."],
    ["Did I leave you enough notes, {b}?", "Plenty. Very clear.", "Phew."],
    ["Thanks for taking over earlier.", "Any time, {a}.", "I'll return the favour."],
  ]),
  ...group("busy", { day: "busy" }, [
    ["Busy day, huh?", "Non-stop since this morning.", "Glad we found a minute."],
    ["Everyone's flat out today.", "That's why this break counts.", "Cheers to that."],
    ["Is it me, or is it hectic?", "Not just you.", "Good. I mean, bad. You know."],
  ]),
  ...group("quiet", { day: "quiet" }, [
    ["Quiet day today.", "I like quiet days.", "Me too. Time to think."],
    ["Where is everyone?", "Out, I think. More sofa for us.", "Best news all day."],
    ["Not much going on, is there?", "Enjoy it while it lasts.", "Good plan."],
  ]),
];

/** The part of the day, from the minute of the local day (735 is 12:15). */
export function dayPart(minute: number): DayPart {
  if (minute < 12 * 60) return "morning";
  if (minute < 13 * 60 + 30) return "lunch";
  if (minute < 17 * 60) return "afternoon";
  return "evening";
}
