import { sprite, type Art } from '../lib/sprite';
export function Sprite({ name, scale, frame, class: cls = '' }: { name: Art; scale?: number; frame?: number; class?: string }) {
  return <i class={`sprite ${cls}`} style={sprite(name, scale, frame)} aria-hidden="true" />;
}
