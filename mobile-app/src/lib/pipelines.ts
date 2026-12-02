// Web pipelines (../src/components/pipelines/*, ../src/app/(dashboard)/pipelines/page.tsx):
// constants, the analytics tiles' math and the admin routes, as the app needs them.
import { useQuery } from '@tanstack/react-query';

import { api } from './api';
import { DEFAULT_STAGES } from './pipeline-utils';
import { useAction } from './queries';

export * from './pipeline-utils';

// ---- Data ------------------------------------------------------------------------

export interface PipelineRow {
  id: string;
  name: string;
  key: string | null;
}

export interface StageRow {
  id: string;
  name: string;
  color: string | null;
  position: number;
  pipeline_id: string;
  ai_hint: string | null;
  ai_events: string[];
}

export interface OwnerProfile {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
}

const pipeKeys = () => [['pipelines'], ['pipeline-full'], ['deals']];

/** Pipelines with their key (real-estate check). */
export function usePipelineRows() {
  return useQuery({
    queryKey: ['pipeline-full', 'list'],
    queryFn: async () => (await api<{ pipelines: PipelineRow[] }>('/api/pipelines')).pipelines,
  });
}

/** Stages with their AI hint and facts (settings screen). */
export function useStageRows(pipelineId: string | null) {
  return useQuery({
    queryKey: ['pipeline-full', 'stages', pipelineId],
    queryFn: async () => (await api<{ stages: StageRow[] }>(`/api/pipelines/${pipelineId}/stages`)).stages,
    enabled: !!pipelineId,
  });
}

export function useOwners() {
  return useQuery({
    queryKey: ['crm-owners'],
    queryFn: async () => (await api<{ profiles: OwnerProfile[] }>('/api/crm/owners')).profiles,
    staleTime: 5 * 60_000,
  });
}

export function useCreatePipeline() {
  return useAction(
    (name: string) =>
      api<{ pipeline: PipelineRow }>('/api/pipelines', {
        body: { name, stages: DEFAULT_STAGES.map((s, position) => ({ ...s, position })) },
      }),
    pipeKeys,
  );
}

export type StageInput = { id: string; name: string; color: string; ai_hint: string | null; ai_events: string[] };

export function useSavePipeline() {
  return useAction(
    ({ id, name, stages }: { id: string; name: string; stages: StageInput[] }) =>
      api(`/api/crm/pipelines/${id}`, { method: 'PUT', body: { name, stages } }),
    pipeKeys,
  );
}

export function useAddStage() {
  return useAction(
    ({ pipelineId, name, color, position }: { pipelineId: string; name: string; color: string; position: number }) =>
      api<{ stage: StageRow }>(`/api/crm/pipelines/${pipelineId}/stages`, { body: { name, color, position } }),
    pipeKeys,
  );
}

export function useDeleteStage() {
  return useAction((id: string) => api(`/api/crm/stages/${id}`, { method: 'DELETE' }), pipeKeys);
}

export function useDeletePipeline() {
  return useAction((id: string) => api(`/api/crm/pipelines/${id}`, { method: 'DELETE' }), pipeKeys);
}

export function useSaveLostReasons() {
  return useAction(
    (reasons: string[] | null) => api('/api/crm/lost-reasons', { method: 'PUT', body: { reasons } }),
    () => [],
  );
}

export function useCreateRealEstatePipeline() {
  return useAction(
    () => api<{ pipelineId: string; created: boolean }>('/api/real-estate/pipeline', { body: {} }),
    pipeKeys,
  );
}

/** Drag on the web board: only the stage changes. */
export function useMoveDealStage() {
  return useAction(
    ({ id, stageId }: { id: string; stageId: string }) =>
      api(`/api/deals/${id}`, { method: 'PATCH', body: { stage_id: stageId } }),
    () => [['deals'], ['contact']],
  );
}

/** The contact's latest conversation (deal's "Abrir conversación"). */
export async function contactConversation(contactId: string): Promise<string | null> {
  try {
    return (await api<{ id: string | null }>(`/api/crm/contacts/${contactId}/conversation`)).id ?? null;
  } catch {
    return null;
  }
}
