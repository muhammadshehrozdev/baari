// The committee drawn as a blue pottery plate: one petal for each seat, in the order of the turns.
const INNER = 58;
const OUTER = 146;

export function petalPath(seats) {
  const widest = Math.min(44, (Math.PI * 112) / seats);
  const length = OUTER - INNER;
  const low = -(INNER + length * 0.36);
  const high = -(OUTER - length * 0.24);
  const w = (widest * 1.1).toFixed(1);
  return `M0 ${-INNER}C${w} ${low.toFixed(1)} ${w} ${high.toFixed(1)} 0 ${-OUTER}`
    + `C-${w} ${high.toFixed(1)} -${w} ${low.toFixed(1)} 0 ${-INNER}Z`;
}

export const petalAngle = (index, seats) => (index * 360) / seats;

export function pointAt(radius, degrees) {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return { x: radius * Math.cos(radians), y: radius * Math.sin(radians) };
}

// What each petal shows, from the first free seat to the last finished month.
export function petalsOf(committee) {
  if (committee.rounds.length) {
    const people = new Map(committee.members.map((m) => [m.id, m]));
    return committee.rounds.map((round) => ({
      key: round.recipientId,
      name: people.get(round.recipientId)?.name ?? '?',
      state: { done: 'done', handed_over: 'done', collecting: 'now', upcoming: 'later' }[round.state],
      mine: round.recipientId === committee.viewerId,
    }));
  }
  return Array.from({ length: committee.seats }, (_, index) => {
    const member = committee.members[index];
    if (!member) return { key: `free-${index}`, name: '', state: 'free' };
    const ready = committee.status === 'sealed' && member.gaveNumber;
    return { key: member.id, name: member.name, state: ready ? 'ready' : 'taken', mine: member.id === committee.viewerId };
  });
}
