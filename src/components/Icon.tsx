/** Icons exported from Figma. The number in a name is its size; each size is its own Figma export. */
const files = import.meta.glob<string>('../assets/icons/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export type IconName =
  | 'calendar-14'
  | 'check-12'
  | 'chevron-16'
  | 'chevron-20'
  | 'chevron-24'
  | 'edit-20'
  | 'link-end'
  | 'link-middle'
  | 'logs-24'
  | 'money-14'
  | 'payment-14'
  | 'people-14'
  | 'plus-20'
  | 'plus-24'
  | 'receipt-14'
  | 'receipt-24'
  | 'settings-24'
  | 'trash-20'
  | 'trash-24'
  | 'user-14';

/** The Figma chevron points left; `turn` rotates it. */
export function Icon({ name, turn }: { name: IconName; turn?: 'right' | 'down' }) {
  const size = Number(name.match(/\d+/)?.[0]);
  const [width, height] = size ? [size, size] : [22.7556, 32];
  return (
    <img
      src={files[`../assets/icons/${name}.svg`]}
      className={turn && `icon--${turn}`}
      style={{ width, height }}
      alt=""
      draggable={false}
    />
  );
}
