import { modes, type Mode } from "./modes";
import { scale } from "./formats";

export function item([prompt, ...options]: string[]) {
  return { prompt, options, key: 0, weight: 1 };
}
const pick = (prompt: string, a: string, b: string, c: string) =>
  item([prompt, a, b, c]);
const many = (prompt: string, a: string, b: string, c: string) => ({
  ...pick(prompt, a, b, c),
  kind: "multi",
  key: [0],
});
const rate = (prompt: string) => ({
  prompt,
  options: scale,
  key: 2,
  weight: 1,
  kind: "scale",
});
const original = (mode: Mode) => ({
  title: modes[mode].title,
  items: modes[mode].bank.map(item),
});
const dating = original("dating");
const short = (title: string, ...indices: number[]) => ({
  title,
  items: indices.map((i) => dating.items[i]),
});

export const templates = {
  dating: [
    dating,
    short("Quick chemistry", 0, 2, 7, 9),
    short("Travel buddies", 1, 4, 6, 8),
    short("Everyday life", 0, 3, 5, 8),
    {
      title: "First date energy",
      items: [
        pick(
          "We’ve got 90 minutes for a first date. Where do we meet?",
          "A street food market",
          "A quiet café",
          "An arcade",
        ),
        pick(
          "There’s a pause in the conversation. What do you do?",
          "Ask a wild hypothetical",
          "Share an awkward story",
          "Enjoy the quiet",
        ),
        many(
          "Which little things make you want a second date?",
          "Remembering a detail",
          "Being kind to staff",
          "Making me laugh",
        ),
        rate("How much do you enjoy a surprise date plan?"),
        pick(
          "The date went well. What happens next?",
          "Plan round two on the spot",
          "Send a message tonight",
          "Sleep on it",
        ),
      ],
    },
    {
      title: "Love across time zones",
      items: [
        pick(
          "Our schedules overlap for twenty minutes. How do we use them?",
          "A video call",
          "A quick game",
          "Talk while doing chores",
        ),
        many(
          "Which little updates make you feel close?",
          "Photos of ordinary moments",
          "Goodnight voice notes",
          "Songs that remind us of each other",
        ),
        pick(
          "A call gets cancelled. What would help most?",
          "A new time right away",
          "A sweet message later",
          "Space to do my own thing",
        ),
        rate("How important is it to have the next visit booked?"),
        pick(
          "It’s our first day together in months. What’s the plan?",
          "A slow day at home",
          "A date somewhere special",
          "See our friends together",
        ),
      ],
    },
    {
      title: "Money and milestones",
      items: [
        pick(
          "How would you split regular date costs?",
          "Take turns",
          "Split equally",
          "Go by income",
        ),
        pick(
          "We’re saving for one big thing. What gets your vote?",
          "A home",
          "A year of travel",
          "A safety net",
        ),
        rate("How important is keeping some money just for yourself?"),
        many(
          "Which purchases would you happily make together?",
          "Concert tickets",
          "Furniture",
          "A shared car",
        ),
        pick(
          "An anniversary is coming up on a tight budget. What sounds best?",
          "Handmade gifts",
          "A picnic",
          "Save for a later celebration",
        ),
      ],
    },
    {
      title: "When we disagree",
      items: [
        pick(
          "A joke lands badly in public. When should we talk?",
          "A quiet word right away",
          "On the way home",
          "After a night’s sleep",
        ),
        many(
          "What helps you feel heard?",
          "Let me finish",
          "Repeat what you understood",
          "Ask what I need",
        ),
        rate("How comfortable are you saying you need a break mid-argument?"),
        pick(
          "We remember the same moment differently. What comes first?",
          "Compare the details",
          "Talk about how it felt",
          "Agree on what to do next time",
        ),
        pick(
          "What tells you we’re okay again?",
          "A hug",
          "A clear apology",
          "Seeing a habit change",
        ),
      ],
    },
    {
      title: "Under one roof",
      items: [
        pick(
          "What happens to the dishes after a late dinner?",
          "Wash as we cook",
          "Do them before bed",
          "Leave them for morning",
        ),
        rate("How much alone time do you need at home?"),
        pick(
          "A friend wants to stay the weekend. What’s the house rule?",
          "An open door",
          "Ask each other first",
          "Day visits only",
        ),
        many(
          "Which routines would you like to share?",
          "Sunday meal prep",
          "Morning walks",
          "Reading before bed",
        ),
        pick(
          "We have a spare room. What does it become?",
          "A creative studio",
          "A guest room",
          "A home gym",
        ),
      ],
    },
    {
      title: "The next five years",
      items: [
        pick(
          "A job offer means moving abroad. What’s your first thought?",
          "When can we leave?",
          "Can we try it for a year?",
          "I want to stay near home",
        ),
        many(
          "Which traditions would you want to build?",
          "Weekly family dinners",
          "An annual trip",
          "Volunteering together",
        ),
        pick(
          "What would make you feel ready to settle down?",
          "Financial stability",
          "Shared values",
          "Time together through ups and downs",
        ),
        rate("How involved should extended family be in everyday life?"),
        pick(
          "What would a good year together look like?",
          "Building a stable routine",
          "Trying lots of new things",
          "Helping each other reach a goal",
        ),
      ],
    },
  ],
  friendship: [
    original("friendship"),
    {
      title: "Can we travel together?",
      items: [
        pick(
          "We’ve just landed. What’s first?",
          "Find local food",
          "Unpack and nap",
          "Start sightseeing",
        ),
        rate("How early are you willing to wake up for a view?"),
        many(
          "What’s worth spending extra on?",
          "A central hotel",
          "A guided experience",
          "A memorable meal",
        ),
        pick(
          "We want to see different places today. What now?",
          "Split up and meet later",
          "Take turns choosing",
          "Find a third option",
        ),
        pick(
          "We miss the last train. Who do you become?",
          "The route finder",
          "The calm one",
          "The one filming the story",
        ),
      ],
    },
    {
      title: "Roommate reality check",
      items: [
        pick(
          "How do you prefer to divide chores?",
          "A rotating schedule",
          "Keep our favourite jobs",
          "Clean as we go",
        ),
        pick(
          "What’s fair game in the fridge?",
          "Everything",
          "Shared basics only",
          "Only what I bought",
        ),
        rate("How quiet do you need the house after ten?"),
        many(
          "What would you happily share?",
          "Kitchen gear",
          "Streaming subscriptions",
          "Clothes",
        ),
        pick(
          "Rent is due next week. How should we keep track?",
          "Automatic payments",
          "A chat reminder",
          "A shared calendar",
        ),
      ],
    },
    {
      title: "Group chat etiquette",
      items: [
        pick(
          "You wake up to 186 messages. What’s your move?",
          "Read every one",
          "Ask for the recap",
          "Jump straight into today",
        ),
        many(
          "What deserves a pinned message?",
          "The next meetup",
          "Everyone’s birthdays",
          "A legendary inside joke",
        ),
        rate("How much do you enjoy surprise group calls?"),
        pick(
          "Someone posts an unflattering photo of you. What would you prefer?",
          "Ask me before posting",
          "Keep it in the chat",
          "Delete it immediately",
        ),
        pick(
          "How should a group choose a dinner spot?",
          "Run a poll",
          "Let the organiser decide",
          "Rotate who picks",
        ),
      ],
    },
    {
      title: "Showing up for each other",
      items: [
        pick(
          "You’ve gone quiet for a week. What would feel good?",
          "A low-pressure text",
          "A direct call",
          "Time until I reach out",
        ),
        many(
          "What kind of help would you welcome on moving day?",
          "Packing boxes",
          "Bringing food",
          "Keeping me company",
        ),
        pick(
          "You’re about to make a questionable decision. What should a friend do?",
          "Be blunt",
          "Ask gentle questions",
          "Wait until I ask",
        ),
        rate("How comfortable are you asking a friend for a favour?"),
        pick(
          "A big plan falls through. What would cheer you up?",
          "A ridiculous distraction",
          "Making a new plan",
          "Talking it all out",
        ),
      ],
    },
    {
      title: "A night out together",
      items: [
        pick(
          "Where should the night start?",
          "A food truck",
          "Karaoke",
          "A friend’s place",
        ),
        pick(
          "Our favourite song comes on. Where are you?",
          "Leading the dance",
          "Singing from my seat",
          "Recording everyone else",
        ),
        many(
          "What belongs in a great night out?",
          "Meeting new people",
          "A late meal",
          "A group photo",
        ),
        rate("How keen are you to keep going past midnight?"),
        pick(
          "One of us wants to leave early. What’s the plan?",
          "Head home together",
          "Arrange a safe ride and check in",
          "Take a breather together first",
        ),
      ],
    },
    {
      title: "Creative sidekicks",
      items: [
        pick(
          "We get a free class together. Which one?",
          "Pottery",
          "Dance",
          "Photography",
        ),
        many(
          "What keeps a shared project fun?",
          "A weekly ritual",
          "A public deadline",
          "Room to improvise",
        ),
        rate("How comfortable are you sharing unfinished work?"),
        pick(
          "Our first attempt is terrible. What do we do?",
          "Laugh and keep it",
          "Ask someone for tips",
          "Start again immediately",
        ),
        pick(
          "Where should the finished piece go?",
          "On our wall",
          "Online for everyone",
          "To a friend as a gift",
        ),
      ],
    },
  ],
  bestie: [
    original("bestie"),
    {
      title: "Guess my food order",
      items: [
        pick(
          "What do I look at first on a menu?",
          "Desserts",
          "The specials",
          "The prices",
        ),
        pick(
          "Someone says ‘just one bite’ of my food. What do I do?",
          "Offer half",
          "Guard my plate",
          "Trade for a bite of theirs",
        ),
        rate("How spicy do I like my food?"),
        many(
          "Which toppings would I add to a burger?",
          "Extra cheese",
          "Pickles",
          "Fried egg",
        ),
        pick(
          "What am I taking home from a bakery?",
          "Something chocolatey",
          "A savoury pastry",
          "Fresh bread",
        ),
      ],
    },
    {
      title: "My childhood era",
      items: [
        pick(
          "Where did I spend most of recess?",
          "On the field",
          "With a book",
          "Chatting with friends",
        ),
        pick(
          "What was I most likely to get in trouble for?",
          "Talking in class",
          "Forgetting homework",
          "Being late",
        ),
        pick(
          "What did I want to be as a kid?",
          "A performer",
          "A scientist",
          "An athlete",
        ),
        pick(
          "What did I collect growing up?",
          "Stickers or cards",
          "Little toys",
          "Cool rocks or shells",
        ),
        pick(
          "Which school day did I look forward to most?",
          "Sports day",
          "A field trip",
          "The talent show",
        ),
      ],
    },
    {
      title: "Inside my phone",
      items: [
        pick(
          "Which app do I open before getting out of bed?",
          "Messages",
          "Social media",
          "The weather",
        ),
        pick(
          "What fills up my camera roll?",
          "Screenshots",
          "Selfies",
          "Food photos",
        ),
        pick(
          "How do I react to an unknown number?",
          "Answer it",
          "Let it ring",
          "Look it up",
        ),
        many(
          "Which things do I save for later?",
          "Recipes",
          "Outfit ideas",
          "Places to visit",
        ),
        pick(
          "My phone is at 9%. What am I doing?",
          "Finding a charger",
          "Switching to low power",
          "Still watching videos",
        ),
      ],
    },
    {
      title: "My main character moment",
      items: [
        pick(
          "I’m cast in a mystery. Who am I?",
          "The detective",
          "The suspicious neighbour",
          "The surprise villain",
        ),
        pick(
          "What plays as I walk into a room?",
          "A dramatic orchestra",
          "A dance anthem",
          "A mellow guitar riff",
        ),
        pick(
          "Which reality show would I survive longest?",
          "A cooking contest",
          "A wilderness challenge",
          "A dating show",
        ),
        rate("How likely am I to cry at a happy ending?"),
        pick(
          "What would my acceptance speech turn into?",
          "A long list of thank-yous",
          "A stand-up routine",
          "Happy tears",
        ),
      ],
    },
    {
      title: "Plan my perfect birthday",
      items: [
        pick(
          "What would I most like to wake up to?",
          "Breakfast in bed",
          "A handwritten letter",
          "A packed suitcase",
        ),
        rate("How much do I enjoy everyone singing to me?"),
        many(
          "Which people would I invite to dinner?",
          "Family",
          "Close friends",
          "Work friends",
        ),
        pick(
          "What would I pick instead of cake?",
          "A tower of doughnuts",
          "A fruit platter",
          "A giant cookie",
        ),
        pick(
          "What would I keep from the day?",
          "A photo strip",
          "Every card",
          "A video of the highlights",
        ),
      ],
    },
    {
      title: "What would I do?",
      items: [
        pick(
          "I find a tiny door in my living room. What’s my move?",
          "Open it",
          "Call you first",
          "Put furniture in front of it",
        ),
        pick(
          "I get a free flight leaving in two hours. What do I grab first?",
          "My passport",
          "A change of clothes",
          "My charger",
        ),
        pick(
          "I can pause time for an hour. How do I spend it?",
          "Take a nap",
          "Explore an empty city",
          "Finish everything I put off",
        ),
        pick(
          "A stranger mistakes me for a celebrity. How do I react?",
          "Play along",
          "Correct them",
          "Ask which one",
        ),
        pick(
          "I can talk to one animal. Who gets the interview?",
          "The neighbour’s cat",
          "A city pigeon",
          "A whale",
        ),
      ],
    },
  ],
};
