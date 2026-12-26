# Safarnama: journeys, end to end

Who it is for: people who are not technical, often on a phone, often adding a trip weeks after coming home. They have hundreds of photos and little patience for forms.

## What gets in the way today

1. **There are no trips.** Sainj, Shangarh and Jibhi were one holiday, but the app holds three unrelated entries.
2. **One place at a time.** A five-stop trip means going through five questions five times.
3. **The map and the list are separate worlds on a phone**, so the thing people love (the map) disappears when they read.
4. **Nothing greets a new person.** The first screen is an empty map.
5. **Sharing is one entry as one file.** Family wants the whole trip.
6. **Safety depends on remembering** to save a copy.

## The new shape

**Journal > Trip > Stop > photos, words, tips.** A trip has a name, a cover, dates and a route. A single day out is simply a trip with one stop. Existing entries become trips automatically: entries within two weeks of each other are grouped, and the person can split or join them.

## The seven journeys

| # | Moment | Steps | It worked if |
| --- | --- | --- | --- |
| 1 | **First open** | Welcome, "Where did you go last?" > pick photos or type a place > the first state lights up | First stop saved in under a minute, with no tutorial |
| 2 | **Bring a whole trip home** (main path) | "Add a trip" > choose all its photos at once > the app sorts them into stops by place and date > fix names, merge or split > name the trip > done | 60 photos become a mapped trip in about two minutes, with no typing required |
| 3 | **Write** | Open a stop > one big page with prompts beside the photos of that day > saved as you type | No save button, nothing lost |
| 4 | **On the road** | "Add a stop here" > photo > one line > done | Three taps, works without signal |
| 5 | **Relive** | Trip cover > scroll the story while the map follows stop by stop > replay | People reach the last stop |
| 6 | **Share** | "Share this trip" > choose what to leave out > one page anyone can open | The receiver needs no app or account |
| 7 | **Learn and dream** | Tap any state or famous place > a short fact and what others noted > "Want to go" > later "Start this trip" | A wish turns into a trip |

Keeping it safe runs through all of them: after each finished trip, the app offers to save a copy, and it says plainly when the last one was made.

## Navigation

Three places, always visible: **Map**, **Trips**, **Discover**, plus one large **Add** button. On a phone the map stays behind a sheet that opens to half or full height, with buttons as well as dragging. On a computer the sheet becomes a side panel.

## Rules for every screen

- One main action per screen. Targets at least 48 px, 8 px apart, body text 17 px or larger.
- Never rely on dragging or a long press alone.
- Undo instead of "Are you sure?" wherever possible.
- Say what happened in plain words, in the same place each time.
- All of it works with no internet, except relief shading, street detail and Wikipedia.

## Kit

| Need | Choice | Why |
| --- | --- | --- |
| Map | MapLibre GL (already here) + Mapterhorn relief | Free, no key, smooth, adds real mountains |
| Screen changes | View Transitions, built into browsers | A photo can grow into its story, with nothing to download |
| Icons | Phosphor duotone | MIT licence, 1,512 icons, takes two theme colours |
| Type | Indian type foundries (Ek Type, Indian Type Foundry) | Latin and Devanagari drawn together, open licences |
| Interface | Preact (already here) | 13 KB, no build step |
