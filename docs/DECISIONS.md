# Decisions

Choices made while you were asleep. Each one is easy to undo.

## The brief was cut off

The message ended part-way through demo 5, at "Each habitat shows its".
Anything after that line never arrived.

I filled the gap like this for Long Route:

- Each habitat shows its **enemies, its effect, its danger and who you can recruit**.
- Key decision: **take the safe path, or the harder one that has what you need?**
- Second decision: **with only 4 places, who goes home?**

If you had written more (other rules, or what to deliver), send it again.

## For all five

| Choice | Why |
| --- | --- |
| One web app with a menu | One link, instant swapping between ideas |
| One shared battle engine | You compare the ideas, not five different combat systems |
| Plain JavaScript, no libraries or build step | Nothing to install or break |
| Shape means role | Square is tough, round is a brawler, triangle is quick, gem and drop shoot |
| The emoji on its belly is its ability | Less to read |
| A forecast bar: Safe to Deadly | It plays the fight out of sight 14 times. It shows the price of each choice without numbers |
| 3 hearts | A loss hurts, but one bad fight does not end the run |
| Sound is off by default | You may be listening to an audiobook. Tap 🔇 to turn it on |
| No saving mid-run | Runs are short. If iPhone closes the page, the run is lost |
| The menu counts runs per demo | The one you replay most is your best evidence |

## 1. Wild Bench

- Marking an enemy makes it angry: 25% more health, 20% more attack. That is the cost of being greedy.
- The net only reaches your half, so you must lure the target in by standing further back.
- Other enemies of the same kind that fall in the net are caught too.
- You start with two of a kind, so your first catch can evolve something straight away.
- After a loss you face the same team again, slightly weaker.

## 2. Night Harvest

- Added **rent** on nights 3, 6 and 8. Without it there was no reason to sell.
- Price peaks when a crop is ripe, then drops. Strength keeps climbing.
- Only crops that survive the night grow.
- Crops cannot be moved once planted.
- A lost night still passes. The final boss is the exception: it returns, still hurt.

## 3. Creature Ranch

- Three jobs: 🍎 feasts, 🥚 new creatures, ⚙️ upgrades. Each fills a small bar.
- No feeding chore. It added upkeep but no interesting choice.
- Added **raid nights** 🔥. With evenly hard nights, "work everyone, always" was as good as thinking.

## 4. Splice

- I read "one body and one ability from each parent" as: one body, plus **two** abilities.
- Which body survives is a coin flip. You see the possible children first.
- 14% chance of a mutation, which adds a third ability. Two parents with the same ability always mutate.
- You get two new creatures after each win, so there is always something to fuse.

## 5. Long Route

- Damage lasts between fights. After each win you choose: recruit or rest.
- Creatures fight better in their home habitat 🏡.
- ☠️ paths are harder, but their recruit has two abilities.

## How the balance was checked

Bots played each demo with different habits. The aim was that thinking beats any fixed habit.
These are bots, not people, so treat the numbers as a rough guide.

| Demo | Fixed habit | Wins | Thinking player | Wins | Runs per habit |
| --- | --- | --- | --- | --- | --- |
| Wild Bench | Never catch / always catch | 0% / 8% | Weighs up both | 33% | 24 |
| Night Harvest | Never sell early / sell all when ripe | 0% / 10% | Decides each night | 35% | 200 |
| Creature Ranch | Work everyone, always | 7% | Rests the best before a hard night | 31% | 70 |
| Splice | Fuse everything into one | 18% | Compares outcomes | 53% | 40 to 50 |
| Long Route | Always easy / always hard | 19% / 6% | Reads the map | 39% | 70 to 100 |

- Typical fight: 10 to 15 seconds at 1x. Early fights can be shorter, about 6 to 8.
- Run length of 5 to 8 minutes is an **estimate**, from fight times plus about 15 seconds of planning each round.

## Not tested

- A real iPhone or Safari. I only had Chrome set to iPhone screen sizes.
- Sound mixing with an audiobook. It asks iOS to mix, but I could not check that it does.

Bots cannot measure fun. That part is yours.
