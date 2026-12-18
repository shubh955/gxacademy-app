import Link from 'next/link';
import { Banner } from '@/components/ui';

export default function NoAccess({ msg }: { msg: string }) {
  return (<>
    <Banner title="No access" sub={msg} />
    <div className="page"><div className="wrap"><Link className="btn btn-navy" href="/">Go to the home page</Link></div></div>
  </>);
}
