-- Reports: messages that failed to go out no longer count anywhere, and
-- "Mensajes de la IA" only counts what an AI agent sent. The other bot
-- messages (booking and order notices, comment replies, automations, flows)
-- are reported apart as "automatic". Production had 96 failed copies of a
-- booking feedback request counted as AI replies.

CREATE OR REPLACE FUNCTION public.reports_base_cte() RETURNS text
    LANGUAGE plpgsql STABLE
    AS $_$
DECLARE
  v_internal TEXT := CASE WHEN public.reports_has_column('messages', 'is_internal')
                          THEN ' AND NOT COALESCE(m.is_internal, false)' ELSE '' END;
  v_team TEXT := CASE
    WHEN to_regclass('public.team_members') IS NULL THEN ''
    WHEN public.reports_has_column('conversations', 'team_id') THEN
      ' AND ($7::uuid IS NULL OR c.team_id = $7 OR c.assigned_agent_id IN (SELECT tm.user_id FROM public.team_members tm WHERE tm.team_id = $7))'
    ELSE
      ' AND ($7::uuid IS NULL OR c.assigned_agent_id IN (SELECT tm.user_id FROM public.team_members tm WHERE tm.team_id = $7))'
  END;
BEGIN
  RETURN format($q$
    conv AS (
      SELECT c.id, c.channel_id
      FROM public.conversations c
      WHERE c.workspace_id = $1
        AND ($5::uuid[] IS NULL OR c.channel_id = ANY($5))
        AND ($6::uuid[] IS NULL
             OR c.assigned_agent_id = ANY($6)
             OR EXISTS (SELECT 1 FROM public.messages m
                        WHERE m.conversation_id = c.id AND m.sender_type = 'agent'
                          AND m.sender_id = ANY($6)
                          AND m.created_at >= $2 AND m.created_at < $3 %1$s))
        %2$s
    ),
    msg AS (
      SELECT m.conversation_id, m.sender_type, m.sender_id, m.ai_agent_id, m.created_at, conv.channel_id
      FROM public.messages m
      JOIN conv ON conv.id = m.conversation_id
      WHERE m.workspace_id = $1
        AND m.created_at >= $2 AND m.created_at < $3
        AND m.content_type <> 'system'
        AND m.status IS DISTINCT FROM 'failed' %1$s
    )
  $q$, v_internal, v_team);
END;
$_$;

CREATE OR REPLACE FUNCTION public.reports_volume(p_ws uuid, p_from timestamp with time zone, p_to timestamp with time zone, p_tz text, p_channels uuid[] DEFAULT NULL::uuid[], p_agents uuid[] DEFAULT NULL::uuid[], p_team uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    AS $_$
DECLARE
  result JSONB;
BEGIN
  PERFORM public.reports_guard(p_ws);
  EXECUTE 'WITH ' || public.reports_base_cte() || $q$
    SELECT jsonb_build_object(
      'by_day', COALESCE((
        SELECT jsonb_agg(x ORDER BY x.day) FROM (
          SELECT to_char(created_at AT TIME ZONE $4, 'YYYY-MM-DD') AS day,
                 count(*) FILTER (WHERE sender_type = 'customer') AS inbound,
                 count(*) FILTER (WHERE sender_type = 'agent') AS agent,
                 count(*) FILTER (WHERE sender_type = 'bot') AS bot
          FROM msg GROUP BY 1) x), '[]'::jsonb),
      'by_channel', COALESCE((
        SELECT jsonb_agg(x) FROM (
          SELECT channel_id,
                 count(*) FILTER (WHERE sender_type = 'customer') AS inbound,
                 count(*) FILTER (WHERE sender_type = 'agent') AS agent,
                 count(*) FILTER (WHERE sender_type = 'bot') AS bot,
                 count(DISTINCT conversation_id) AS conversations
          FROM msg GROUP BY 1) x), '[]'::jsonb),
      'heatmap', COALESCE((
        SELECT jsonb_agg(x) FROM (
          SELECT (extract(isodow FROM created_at AT TIME ZONE $4)::int - 1) AS dow,
                 extract(hour FROM created_at AT TIME ZONE $4)::int AS hour,
                 count(*) AS inbound
          FROM msg WHERE sender_type = 'customer' GROUP BY 1, 2) x), '[]'::jsonb),
      'by_agent', COALESCE((
        SELECT jsonb_agg(x) FROM (
          SELECT sender_id AS user_id, count(*) AS messages, count(DISTINCT conversation_id) AS conversations
          FROM msg WHERE sender_type = 'agent' AND sender_id IS NOT NULL GROUP BY 1) x), '[]'::jsonb),
      'by_ai_agent', COALESCE((
        SELECT jsonb_agg(x) FROM (
          SELECT ai_agent_id, count(*) AS messages, count(DISTINCT conversation_id) AS conversations
          FROM msg WHERE sender_type = 'bot' AND ai_agent_id IS NOT NULL GROUP BY 1) x), '[]'::jsonb),
      'automatic', (
        SELECT jsonb_build_object('messages', count(*), 'conversations', count(DISTINCT conversation_id))
        FROM msg WHERE sender_type = 'bot' AND ai_agent_id IS NULL),
      'mix', (
        SELECT jsonb_build_object(
          'ai_only', count(*) FILTER (WHERE b > 0 AND a = 0),
          'human_only', count(*) FILTER (WHERE a > 0 AND b = 0),
          'both', count(*) FILTER (WHERE a > 0 AND b > 0),
          'no_reply', count(*) FILTER (WHERE a = 0 AND b = 0 AND c > 0))
        FROM (SELECT conversation_id,
                     count(*) FILTER (WHERE sender_type = 'agent') AS a,
                     count(*) FILTER (WHERE sender_type = 'bot') AS b,
                     count(*) FILTER (WHERE sender_type = 'customer') AS c
              FROM msg GROUP BY 1) s),
      'conversations_started', (
        SELECT count(*) FROM public.conversations c JOIN conv ON conv.id = c.id
        WHERE c.created_at >= $2 AND c.created_at < $3)
    )
  $q$ INTO result USING p_ws, p_from, p_to, p_tz, p_channels, p_agents, p_team;
  RETURN result;
END;
$_$;
