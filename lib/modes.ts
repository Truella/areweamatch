import { questions } from "./questions";
export const modes = {
  dating: {
    label: "Dating",
    title: "Are we a match?",
    theme: "Rose",
    intro: "Compare your dating preferences.",
    bank: questions,
  },
  friendship: {
    label: "Friendship",
    title: "Could we be besties?",
    theme: "Sage",
    intro: "Compare how you like to spend time together.",
    bank: [
      [
        "How often should we check in?",
        "Daily updates",
        "A weekly catch-up",
        "Whenever we feel like it",
      ],
      [
        "Pick a perfect Saturday together.",
        "Brunch and a walk",
        "Stay in with a movie",
        "Explore somewhere new",
      ],
      [
        "What’s your group chat style?",
        "Voice notes",
        "Memes all day",
        "Mostly reading",
      ],
      [
        "When should we make plans?",
        "Weeks ahead",
        "A few days before",
        "Same day",
      ],
      [
        "How do you recharge?",
        "Time alone",
        "One close friend",
        "A big gathering",
      ],
      [
        "A friend has a rough day. What helps?",
        "Listening",
        "A distraction",
        "A practical plan",
      ],
      [
        "How do you celebrate birthdays?",
        "A surprise party",
        "A quiet dinner",
        "A thoughtful note",
      ],
      ["Which trip sounds best?", "City break", "Camping", "Beach weekend"],
      [
        "How should we handle a misunderstanding?",
        "Call right away",
        "Talk in person",
        "Take a little time",
      ],
      [
        "What keeps a long-distance friendship going?",
        "Video calls",
        "Sharing daily photos",
        "Planning reunions",
      ],
    ],
  },
  bestie: {
    label: "Bestie challenge",
    title: "How well do you know me?",
    theme: "Lavender",
    intro: "Choose your answers and let friends guess them.",
    bank: [
      ["What’s my go-to comfort food?", "Pizza", "Noodles", "Ice cream"],
      [
        "Which message am I most likely to send?",
        "On my way!",
        "Can I call you?",
        "Look at this meme",
      ],
      [
        "What’s my ideal birthday?",
        "Dinner with friends",
        "A weekend away",
        "A day to myself",
      ],
      [
        "What would I spend a surprise bonus on?",
        "A trip",
        "New clothes",
        "Something for home",
      ],
      [
        "Where will you find me at a party?",
        "On the dance floor",
        "By the snacks",
        "Talking in a corner",
      ],
      [
        "Which superpower would I choose?",
        "Flying",
        "Time travel",
        "Teleportation",
      ],
      ["What am I most likely to lose?", "Keys", "Charger", "Sunglasses"],
      ["What would I order at a café?", "Coffee", "Tea", "Juice"],
      ["What’s my comfort watch?", "Comedy", "Reality TV", "A mystery"],
      [
        "What’s my role on a trip?",
        "Planner",
        "Photographer",
        "Snack supplier",
      ],
    ],
  },
};
export type Mode = keyof typeof modes;
export function modeInfo(mode?: Mode) {
  return modes[mode || "dating"];
}
export function outcome({ mode, matched, score }: any) {
  if (mode === "bestie")
    return score === 100
      ? "You know me by heart!"
      : matched
        ? "Bestie status unlocked!"
        : "Still a few surprises!";
  if (mode === "friendship")
    return matched ? "Potential besties!" : "Different friendship styles";
  return matched ? "It’s a match!" : "Below the match score this time";
}
