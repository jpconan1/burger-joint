# Interaction matrix (draft)

Use this to decide what each button means before changing handlers. `Pickup` and `Interact` are the game's two item actions. This records intended behavior; rows marked **decide** need JP's design call.

| Held | Target | Pickup intent | Interact intent | Status |
| --- | --- | --- | --- | --- |
| Empty hand | Loose item | Take item | Take item if no special action | Current |
| Empty hand | Box or container | Take whole container | Take one item | Current |
| Item | Empty counter | Put item down | Put item down | Current |
| Box or stack | Empty counter | Put whole container down | Deal one item | Current |
| Box of raw food | Grill or fryer | Deal one item when whole box cannot fit | Deal one item | Current |
| Bun | Cooked patty or ready topping | Build burger | Build burger | Current |
| Burger | Ready topping | Add topping | Add topping | Current |
| Empty plate | Loose unwrapped burger or cooked side | Put food on plate | Put food on plate | Current |
| Empty plate | Loose bun | Put bun on plate | Put bun on plate | **Proposed** |
| Plated bun | Cooked patty or ready topping | Build burger on plate | Build burger on plate | **Proposed** |
| Loose bun or ingredient | Empty plate on counter | Put food on plate | Put food on plate | **Decide**: which ingredients may start a plate? |
| Plate with food | Plate with food | Combine compatible contents | Combine compatible contents | Current, but transfer direction differs by path |
| Wrapped burger | Plate | No action | No action | Current |
| Dirty plate | Food | No action | No action | Current |
| Invalid combination | Occupied counter | No action | No action | **Decide**: should either button swap held and target items? |

## Decisions for first pass

1. Can a plate start with any burger ingredient, or only a bun? Current plate permits only an assembled burger and cooked side.
2. If an ingredient is placed on an empty plate, should it stay loose until a bun arrives, or immediately become a burger base?
3. Should pickup and interact mean the same thing when adding food to a plate? Current handlers often do, but some container paths differ.

## Code seams

- `src/systems/interactions/CombineUtils.js`: plate eligibility and pairwise combination.
- `src/systems/interactions/ContainerHandlers.js`: held and targeted plate transfers, with repeated plate rules.
- `src/systems/InteractionSystem.js`: action priority and fallbacks.
- `src/systems/TargetEligibility.js`: previews actions by running handlers on copies; changes to action rules affect target highlighting.

Next pass: resolve the three decisions, make one plate eligibility rule, then use the matrix as scenario checks for both buttons and both item directions.
