// What the pages of the settings are made of, beside the rows in parts.tsx.

import * as React from 'react';

import { t } from '../../shared/words.ts';
import { Icon, type IconName } from '../icons.tsx';
import { SetRow } from '../parts.tsx';
import { Button, Menu, Pop, say, Switch, type MenuItem } from '../ui/ui.tsx';

export const failed = (): void => void say(t('That did not work, try again'), { bad: true });
/** For what comes up at the foot of a page, and is only there once. */
export const showWhole = (element: HTMLElement | null): void => element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

export function SwitchRow({ name, icon, on, onChange }: { name: string; icon?: IconName; on: boolean; onChange: (on: boolean) => void }) {
  return <SetRow name={name} icon={icon}><Switch label={name} on={on} onChange={onChange} /></SetRow>;
}

/** One of several, behind a button that says which. */
export function Choose<Id extends string>({ label, value, options, onChange, more = [] }: {
  label: string;
  value: Id;
  options: readonly (readonly [Id, string, React.ReactElement?])[];
  onChange: (id: Id) => void;
  /** What can be done instead of choosing. */
  more?: MenuItem[];
}) {
  return (
    <Pop label={label} placement="bottom-end" button={(props) => <Button kind="plain" {...props}><span className="choose">{options.find(([id]) => id === value)?.[1] ?? value}</span><Icon name="down" size={12} /></Button>}>
      {(close) => <Menu onDone={close} items={[...options.map(([id, name, icon]) => ({ id: `is-${id}`, label: name, icon, checked: id === value, run: () => onChange(id) })), ...more]} />}
    </Pop>
  );
}

/** A number, by how far along the line it is. */
export function Slide({ label, value, least, most, step, onChange }: { label: string; value: number; least: number; most: number; step: number; onChange: (value: number) => void }) {
  return (
    <>
      <input
        type="range"
        className="slide"
        aria-label={label}
        min={least}
        max={most}
        step={step}
        value={value}
        style={{ '--part': `${(value - least) / (most - least) * 100}%` } as React.CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="slide-now">{value}</span>
    </>
  );
}

/** Some to choose from by how they look, `inRow` beside each other. */
export function Pics({ label, inRow, tall, children }: { label: string; inRow: number; tall?: number; children: React.ReactNode }) {
  return <div className="pics" role="group" aria-label={label} data-name={label} style={{ '--in-row': inRow, ...(tall ? { '--tall': `${tall}px` } : {}) } as React.CSSProperties}>{children}</div>;
}
export const Pic = ({ name, on, onPick, children, ...rest }: { name: string; on?: boolean; onPick: () => void; children: React.ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'name'>) => (
  <button type="button" className="pic" aria-pressed={on} onClick={onPick} {...rest}><span aria-hidden="true">{children}</span><em>{name}</em></button>
);
