import { firstName } from '../lib/format.js';

export function statusLine(committee, t) {
  const { status, members, seats, rounds, currentRound, viewerId } = committee;
  if (status === 'forming') return t('status.forming', { taken: members.length, seats });
  if (status === 'sealed') return t('status.sealed', { given: members.filter((m) => m.gaveNumber).length, seats });
  if (status === 'completed') return t('status.completed');
  const { recipientId } = rounds[currentRound - 1];
  if (recipientId === viewerId) return t('status.your_turn', { month: currentRound, seats });
  const { name } = members.find((m) => m.id === recipientId);
  return t('status.active', { month: currentRound, seats, name: firstName(name) });
}
