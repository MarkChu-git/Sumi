import * as React from 'react';

import type { Post, PostFields } from '../shared/model.ts';
import { atWidth, isUnsplash, UNSPLASH_HOME } from '../shared/pictures.ts';
import { t } from '../shared/words.ts';
import { api } from './api.ts';
import { canCrop, Crop } from './Crop.tsx';
import { Alt } from './editor/cards/parts.tsx';
import { useWorld } from './library.tsx';
import { Pictures } from './Pictures.tsx';
import { Area } from './parts.tsx';
import { keepPicture, whyNotSent } from './sync/files.ts';
import type { Sync } from './sync/sync.ts';
import { Button, say } from './ui/ui.tsx';
import { Img } from './ui/Img.tsx';
import { undoing } from './undo.ts';

const NO_COVER: Partial<PostFields> = { shareImage: '', shareImageAlt: '', shareImageCaption: '', shareImageBy: null };
const coverOf = ({ shareImage, shareImageAlt, shareImageCaption, shareImageBy }: Post) => ({ shareImage, shareImageAlt, shareImageCaption, shareImageBy });

/** Off at once, with a moment to think again. After that it is still in the version history. */
export function removeCover(sync: Sync, post: Post): void {
  const was = coverOf(post);
  sync.update('post', post.id, NO_COVER);
  say(t('Cover removed'), { icon: 'trash', action: undoing(sync, () => sync.update('post', post.id, was)) });
}

export function CoverPicker({ post, onClose }: { post: Post; onClose: () => void }) {
  const { sync } = useWorld();
  const set = (fields: Partial<PostFields>) => {
    // As it is by now: an upload may have taken a while.
    const was = coverOf(sync.posts.find(({ id }) => id === post.id) ?? post);
    sync.update('post', post.id, { ...NO_COVER, ...fields });
    if (was.shareImage && was.shareImage !== fields.shareImage) say(t('Cover replaced'), { action: undoing(sync, () => sync.update('post', post.id, was)) });
  };
  return (
    <Pictures
      label={t('Choose a cover')}
      onClose={onClose}
      onAddress={({ src, alt = '' }) => set({ shareImage: src, shareImageAlt: alt })}
      onPhoto={(photo) => {
        set({ shareImage: photo.src, shareImageAlt: photo.alt, shareImageBy: photo.by });
        void api.usePhoto(photo.src).catch(() => undefined);
      }}
      onFiles={([file]) => {
        say(t('Uploading'));
        keepPicture(file!).then((shareImage) => set({ shareImage }), (error: unknown) => say(whyNotSent(error), { bad: true }));
      }}
    />
  );
}

/** On top of the page, the way most sites show it. */
export function Cover({ post, fixed, onChange, onDown }: { post: Post; fixed: boolean; onChange: () => void; onDown: () => void }) {
  const { sync } = useWorld();
  const [bad, setBad] = React.useState<string | null>(null);
  const [cropping, setCropping] = React.useState(false);
  const { shareImage: src, shareImageBy: by } = post;
  // Where nothing hovers, what can be done with it comes with a tap on it.
  const box = React.useRef<HTMLElement>(null);
  const [touched, setTouched] = React.useState(false);
  React.useEffect(() => {
    if (!touched) return undefined;
    const away = (event: PointerEvent) => { if (!(event.target instanceof Element && (box.current?.contains(event.target) || event.target.closest('.hang, dialog')))) setTouched(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [touched]);
  if (!src) return null;
  return (
    <figure ref={box} className="cover" data-touched={touched || undefined}>
      {bad === src
        ? <p className="cover-bad" title={src}>{t('The cover will not open')}</p>
        : <Img src={atWidth(src, 1600)} alt={post.shareImageAlt} referrerPolicy="no-referrer" onError={() => setBad(src)} onClick={() => setTouched(!touched)} />}
      {!fixed && <div className="ed-tools">
        <Alt value={post.shareImageAlt} onSave={(shareImageAlt) => sync.update('post', post.id, { shareImageAlt })} />
        {canCrop(src) && bad !== src && <Button icon="crop" label={t('Crop')} onClick={() => setCropping(true)} />}
        <Button icon="swap" label={t('Replace')} onClick={onChange} />
        <Button icon="close" label={t('Remove')} onClick={() => removeCover(sync, post)} />
      </div>}
      {cropping && <Crop src={src} onClose={() => setCropping(false)} onCut={(cut) => { sync.update('post', post.id, { shareImage: cut.src }); say(t('Cropped'), { action: undoing(sync, () => sync.update('post', post.id, { shareImage: src })) }); }} />}
      <figcaption className="ed-caption">
        <Area label={t('Cover caption')} fixed={fixed} placeholder={fixed ? '' : t('Add a caption')} value={post.shareImageCaption} onChange={(shareImageCaption) => sync.update('post', post.id, { shareImageCaption })} onDown={onDown} />
        {by && <span>{by.url ? <a href={by.url} target="_blank" rel="noreferrer">{by.name}</a> : by.name}{isUnsplash(by.url) && <> / <a href={UNSPLASH_HOME} target="_blank" rel="noreferrer">Unsplash</a></>}</span>}
      </figcaption>
    </figure>
  );
}
