import { Empty } from '../components/ui/Empty';
import type { IconName } from '../components/ui/Icon';

export function Placeholder({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <div className="px-4 pt-14">
      <Empty icon={icon} title={title} body={body} />
    </div>
  );
}
