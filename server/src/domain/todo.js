// The to-do list on the home page: what this person has to do next in a committee.
// It is worked out from the committee every time, so it can never be out of date.

function organizerTodos(view, now) {
  const todos = [];
  if (view.status === 'forming') {
    if (view.requests.length) todos.push({ type: 'review_requests', count: view.requests.length });
    const open = view.seats - view.members.length;
    todos.push(open > 0 ? { type: 'invite', count: open } : { type: 'seal' });
  }
  if (view.status === 'sealed') {
    const missing = view.members.filter((m) => !m.gaveNumber).length;
    if (missing === 0 || now >= view.draw.openWithoutAllAt) todos.push({ type: 'draw' });
  }
  const submitted = view.rounds
    .flatMap((r) => Object.values(r.payments))
    .filter((p) => p.status === 'submitted').length;
  if (submitted) todos.push({ type: 'check_payments', count: submitted });

  const current = view.rounds.find((r) => r.state === 'collecting');
  if (current && current.confirmed === view.seats) todos.push({ type: 'hand_over', round: current.round });
  return todos;
}

function memberTodos(view) {
  const todos = [];
  if (view.status === 'sealed' && view.draw.myNumber === null) todos.push({ type: 'give_number' });
  for (const round of view.rounds) {
    const payment = round.payments[view.viewerId];
    const owed = !payment || payment.status === 'rejected';
    if (owed && round.round <= view.currentRound) {
      todos.push({
        type: payment ? 'pay_again' : 'pay', round: round.round, dueDate: round.dueDate, overdue: round.overdue,
      });
    }
    if (round.state === 'handed_over' && round.recipientId === view.viewerId) {
      todos.push({ type: 'confirm_received', round: round.round });
    }
  }
  return todos;
}

// What other people are waiting for comes first, inviting more people last.
const ORDER = [
  'confirm_received', 'pay_again', 'pay', 'give_number', 'draw', 'hand_over', 'check_payments', 'seal',
  'review_requests', 'invite',
];
export const byImportance = (a, b) => (
  Number(b.overdue ?? false) - Number(a.overdue ?? false) || ORDER.indexOf(a.type) - ORDER.indexOf(b.type));

export function todosFor(view, now = new Date()) {
  return [
    ...(view.role.member ? memberTodos(view) : []),
    ...(view.role.organizer ? organizerTodos(view, now) : []),
  ].map((todo) => ({ ...todo, committeeId: view.id, committeeName: view.name }));
}
