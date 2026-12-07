import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Info, AlertTriangle, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import api, { parseError } from '../api/client';
import useList from '../hooks/useList';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, EmptyState, Pagination, Skeleton, Tabs } from '../components/ui/Display';
import { timeAgo, cx } from '../utils/format';

const SEV = { info: [Info, 'bg-blue-100 text-blue-700'], success: [CheckCircle2, 'bg-ok-soft text-ok'], warning: [AlertTriangle, 'bg-warn-soft text-warn'], danger: [XCircle, 'bg-bad-soft text-bad'] };

export default function Notifications() {
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const list = useList('/notifications', { unread: '' }, { limit: 15 });
  const refreshBell = () => window.dispatchEvent(new Event('pms:notifications'));

  const open = async (n) => {
    if (!n.isRead) { await api.patch(`/notifications/${n._id}/read`).catch(() => {}); list.reload(); refreshBell(); }
    if (n.link) navigate(n.link);
  };
  const markAll = async () => { try { await api.post('/notifications/read-all'); list.reload(); refreshBell(); } catch (e) { toast.error(parseError(e).message); } };
  const scan = async () => { try { await api.post('/notifications/scan'); toast.success('Stock and expiry re-scanned'); list.reload(); refreshBell(); } catch (e) { toast.error(parseError(e).message); } };

  return (
    <div className="space-y-5">
      <PageHeader title="Notifications" subtitle="Low stock, expiry and system alerts." actions={<>
        {can('inventory:write') && <button className="btn-ghost" onClick={scan}><RefreshCw className="h-4 w-4" />Scan now</button>}
        <button className="btn-ghost" onClick={markAll}><CheckCheck className="h-4 w-4" />Mark all read</button></>} />
      <Tabs value={list.filters.unread} onChange={(v) => list.setFilter('unread', v)} tabs={[{ value: '', label: 'All' }, { value: 'true', label: 'Unread', count: list.meta.unread }]} />
      <div className="card overflow-hidden">
        {list.loading && !list.data.length ? <div className="space-y-3 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
          : !list.data.length ? <EmptyState icon={Bell} title="You're all caught up" message="New alerts will show up here." /> : (
            <ul className="divide-y divide-ink-100">
              {list.data.map((n) => {
                const [Icon, tone] = SEV[n.severity] || SEV.info;
                return (
                  <li key={n._id}><button onClick={() => open(n)} className={cx('flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-teal-50/60', !n.isRead && 'bg-lime-100/40')}>
                    <span className={cx('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full', tone)}><Icon className="h-[18px] w-[18px]" /></span>
                    <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate font-medium">{n.title}</span>{!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-teal-700" aria-label="Unread" />}</span><span className="block text-sm text-ink-500">{n.message}</span></span>
                    <span className="shrink-0 text-xs text-ink-400">{timeAgo(n.createdAt)}</span>
                  </button></li>
                );
              })}
            </ul>
          )}
        {list.data.length > 0 && <Pagination page={list.page} totalPages={list.meta.totalPages} total={list.meta.total} pageSize={list.pageSize} setPage={list.setPage} shown={list.data.length} />}
      </div>
    </div>
  );
}
