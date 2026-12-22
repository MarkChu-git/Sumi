import * as React from 'react';

import { t } from '../shared/words.ts';
import { useShell } from './shell.ts';
import { Button } from './ui/ui.tsx';

/** The line above a page. */
export function Head({ sideOpen, children }: { sideOpen: boolean; children: React.ReactNode }) {
  const { openSide } = useShell();
  return (
    <header className="head">
      {!sideOpen && <Button icon="sidebar" label={t('Open sidebar')} onClick={openSide} />}
      {children}
    </header>
  );
}
