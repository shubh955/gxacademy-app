import { requireUser } from '@/lib/auth';
import { listCourses } from '@/lib/catalog';
import { statusMap } from '@/lib/learning';
import { assignedCourseIds } from '@/lib/menu';
import { assignedDue } from '@/lib/account';
import { Banner, CourseCard, Empty } from '@/components/ui';
import { fmtDate, sydDate } from '@/lib/util';

export const metadata = { title: 'Assigned To Me' };

export default async function AssignedToMe() {
  const u = await requireUser('/assigned-to-me');
  const ids = await assignedCourseIds(u);
  const [list, st, due] = await Promise.all([
    ids.length ? listCourses({ ids }) : Promise.resolve([]),
    statusMap(u.id, ids),
    u.practice ? assignedDue(u.practice.id) : Promise.resolve({} as Record<number, string | null>),
  ]);
  const today = sydDate();
  return (<>
    <Banner title="Assigned To Me" sub={u.practice ? `Courses your practice (${u.practice.name}) has asked you to complete.` : undefined} crumbs={[['Home', '/'], ['Assigned To Me']]} />
    <div className="page"><div className="wrap">
      {list.length ? (
        <div className="grid g3">
          {list.map(c => {
            const d = due[c.id], done = st[c.id]?.completed;
            return (
              <div key={c.id} className="assigned-item">
                <CourseCard c={c} status={st[c.id]} />
                {d && <div className={'due small' + (!done && d < today ? ' late' : '')}>{done ? 'Completed' : d < today ? 'Overdue: was due ' : 'Due by '}{done ? '' : fmtDate(d)}</div>}
              </div>
            );
          })}
        </div>
      ) : <Empty>No courses have been assigned to you.</Empty>}
    </div></div>
  </>);
}
