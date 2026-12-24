// Minimal in-memory store for the native client. No DOM, React or browser timers.
export function create(factory) {
  let state;
  const setState = patch => { state = {...state, ...(typeof patch==='function'?patch(state):patch)}; };
  const getState = () => state;
  state = factory(setState,getState);
  return {setState,getState};
}
export function applyNodeChanges(changes,nodes) {
  return changes.reduce((rows,c) => c.type==='remove'?rows.filter(n=>n.id!==c.id):
    rows.map(n=>n.id===c.id && c.position?{...n,position:c.position}:n),nodes)
}
export const applyEdgeChanges=applyNodeChanges;

