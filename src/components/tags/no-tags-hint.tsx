'use client';

import Link from 'next/link';
import { useWorkspace } from '@/hooks/use-workspace';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';

/** "No tags yet", with a link to create them for whoever may manage tags. */
export function NoTagsHint({ className }: { className?: string }) {
  const t = useT();
  const { manages } = useWorkspace();
  return (
    <p className={cn('text-xs text-muted-foreground', className)}>
      {t('common.noTags.empty')}{' '}
      {manages('tags') ? (
        <Link href="/settings?tab=tags" className="font-medium text-primary underline-offset-2 hover:underline">
          {t('common.noTags.create')}
        </Link>
      ) : (
        t('common.noTags.askAdmin')
      )}
    </p>
  );
}
