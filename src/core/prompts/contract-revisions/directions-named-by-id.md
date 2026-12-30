# A card names a standing direction by its id

INF-17125's approved plan, part crew-name-directions.
The captain saw a merge note that quoted a whole direction over 17 lines, and other cards that named a direction and never said what it was, and asked for one form everywhere: a link, "this way we never need to render the full content as text".
The app now links a direction's id in any card's text and shows its words beside the card (`docs/knowledge.md`, "Directions a card names"), but no rule told an author to write the id or to leave the words out.

What the first mate and every crewmate are now told, in its one home, `CARD_AUTHORING` (`src/core/prompts/cardContract.ts`), right after the sentence on old and new wording:

- "A card names a standing direction by its whole d: id written as plain text, which the app links with its words, and never quotes them, except a change to its wording in that figure."

"That figure" is the `data-inf-wording` figure of the sentence before it, the one place a card prints a direction's words.
The rule speaks for every project: any project can hold standing directions.
The first mate's fixed context and a crewmate's card rules each grow by about 40 tokens.

No served sentence is removed or altered.
