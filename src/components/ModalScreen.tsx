import type { ReactNode } from 'react';
import { SheetScreen } from './ui';

/** Pushed screen with a back arrow, title and the kit's sheet body. */
export function ModalScreen({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <SheetScreen back title={title} right={right} bottomSpace={40}>
      {children}
    </SheetScreen>
  );
}
