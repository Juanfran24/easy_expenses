// Drafts already saved or discarded in this process. They stay hidden even if
// the keystore write that consumes them fails, so they cannot be saved twice.
// Its own module so the notice and the draft events can share it without an
// import cycle.
const settled = new Set<string>();

export const markDraftSettled = (id: string) => { settled.add(id); };
export const isDraftSettled = (id: string) => settled.has(id);
