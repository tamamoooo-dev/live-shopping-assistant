// place.js — gives `parent` exactly these children, in this order. What already
// stands in its place is not touched, so a list that grew by one card costs one
// card: nothing else is drawn again, and rows keep their place sideways.
export function place(parent, nodes) {
  let at = parent.firstChild;
  for (const node of nodes) {
    if (node === at) at = at.nextSibling;
    else parent.insertBefore(node, at);
  }
  while (at) {
    const next = at.nextSibling;
    at.remove();
    at = next;
  }
}
