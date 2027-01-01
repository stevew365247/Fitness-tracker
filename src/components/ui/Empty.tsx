import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export function Empty({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-full border border-hairline bg-raised text-champagne-dim">
        <Icon name={icon} size={24} />
      </div>
      <h3 className="mb-1.5 text-[16px] font-medium tracking-[-0.01em]">{title}</h3>
      <p className="mb-5 max-w-[260px] text-[13.5px] leading-relaxed text-muted">{body}</p>
      {action}
    </div>
  );
}
