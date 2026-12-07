import { INDUSTRIES, PRODUCT_PLURAL } from '@/lib/industries';
import type { NavContext } from '@/lib/nav';
import { useSession } from '@/providers/session';

/** Modules, role and industry nouns of the active business, for the menu and section tabs. */
export function useNavContext(): NavContext {
  const session = useSession();
  const industry = session.workspace?.industry ?? null;
  const own = (session.workspace?.settings as { labels?: { es?: Record<string, string> } } | null)?.labels?.es ?? {};
  return {
    modules: session.modules,
    industry,
    can: session.can,
    sections: session.sections,
    labels: {
      ...(INDUSTRIES.find((x) => x.id === industry)?.labels ?? {}),
      productPlural: (industry && PRODUCT_PLURAL[industry]) || 'Productos',
      ...own,
    },
  };
}
