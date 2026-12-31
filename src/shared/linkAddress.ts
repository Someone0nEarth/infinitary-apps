/**
 * The link addresses a person can use outside the app, which Copy address and
 * the copy key on a focused link take. A link within a card's own page resolves
 * to about:srcdoc, which leads nowhere outside it.
 */
export const COPYABLE_ADDRESS = /^(https?|mailto):/i;
