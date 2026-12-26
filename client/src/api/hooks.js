import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client.js';

const SECOND = 1000;

export const useMe = () => useQuery({
  queryKey: ['me'],
  queryFn: async () => (await api('/auth/me')).user,
  staleTime: 60 * SECOND,
});

export const useCommittees = () => useQuery({
  queryKey: ['committees'],
  queryFn: () => api('/committees'),
  refetchInterval: 30 * SECOND,
});

export const useCommittee = (id) => useQuery({
  queryKey: ['committee', id],
  queryFn: async () => (await api(`/committees/${id}`)).committee,
  // While the numbers come in, everybody waits for the same moment, so look more often.
  refetchInterval: (query) => (query.state.data?.status === 'sealed' ? 4 : 15) * SECOND,
});

export const useActivity = (id) => useQuery({
  queryKey: ['committee', id, 'activity'],
  queryFn: async () => (await api(`/committees/${id}/activity`)).activity,
});

export const useDrawRecord = (id) => useQuery({
  queryKey: ['draw', id],
  queryFn: async () => (await api(`/committees/${id}/draw`)).record,
  staleTime: Infinity,
});

export const useInvite = (code) => useQuery({
  queryKey: ['invite', code],
  queryFn: async () => (await api(`/invites/${code}`)).invite,
});

export const useDemoPeople = (enabled) => useQuery({
  queryKey: ['demo-people'],
  queryFn: async () => (await api('/demo/people')).people,
  enabled,
  staleTime: Infinity,
});

// A change to a committee. The page is up to date before the button becomes active again.
export function useChange(send, { onSuccess } = {}) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: async (result, input) => {
      onSuccess?.(result, input);
      await Promise.all(['committees', 'committee', 'invite'].map((key) => (
        queries.invalidateQueries({ queryKey: [key] }))));
    },
  });
}

// Logging in or out, or becoming somebody else in the demo: nothing seen before may stay.
export function useSessionChange(send, { onSuccess } = {}) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: async (result) => {
      await queries.cancelQueries();
      queries.setQueryData(['me'], result?.user ?? null);
      onSuccess?.(result);
      queries.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' && !q.isActive() });
      await queries.resetQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    },
  });
}
