'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useCRM } from '../../context/CRMContext';
import {
  Bell,
  CheckCheck,
  Clock,
  FileText,
  UserCheck,
  AlertTriangle,
  ArrowRight,
  X,
  Receipt,
  CreditCard,
  MessageSquare,
  CheckCircle2,
  Repeat,
} from 'lucide-react';

export const NotificationDrawer: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSelectLead: (leadId: string) => void;
}> = ({ isOpen, onClose, onSelectLead }) => {
  const router = useRouter();
  const { notifications, markNotificationRead, markAllNotificationsRead } = useCRM();

  if (!isOpen) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'FOLLOW_UP_REMINDER':
      case 'FOLLOWUP_DUE':
        return <Clock className="w-4 h-4 text-purple-600" />;
      case 'OVERDUE_FOLLOW_UP':
      case 'INVOICE_OVERDUE':
      case 'MILESTONE_OVERDUE':
        return <AlertTriangle className="w-4 h-4 text-rose-600" />;
      case 'NEW_LEAD':
      case 'LEAD_STATUS_CHANGED':
        return <UserCheck className="w-4 h-4 text-blue-600" />;
      case 'LEAD_REASSIGNED':
        return <UserCheck className="w-4 h-4 text-indigo-600" />;
      case 'PROPOSAL_READY':
      case 'PROPOSAL_STATUS_CHANGED':
        return <FileText className="w-4 h-4 text-emerald-600" />;
      case 'CLIENT_MESSAGE':
        return <MessageSquare className="w-4 h-4 text-sky-600" />;
      case 'PAYMENT_RECEIVED':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case 'INVOICE_CREATED':
      case 'INVOICE_ISSUED':
      case 'INVOICE_DUE_SOON':
      case 'INVOICE_DUE_TODAY':
        return <Receipt className="w-4 h-4 text-indigo-600" />;
      case 'BILLING_PLAN_ACTIVATED':
      case 'BILLING_PLAN_PAUSED':
      case 'BILLING_PLAN_CANCELLED':
      case 'BILLING_PLAN_COMPLETED':
        return <Repeat className="w-4 h-4 text-indigo-600" />;
      case 'MILESTONE_COMPLETED':
      case 'MILESTONE_APPROVED':
        return <CreditCard className="w-4 h-4 text-emerald-600" />;
      default:
        return <Bell className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />
      <div className="fixed top-0 right-0 z-50 h-screen w-full max-w-sm sm:max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">Notifications</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={markAllNotificationsRead}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all read
            </button>
            <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">No notifications at this time.</div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  markNotificationRead(n.id);
                  if (n.actionUrl) {
                    router.push(n.actionUrl);
                    onClose();
                  } else if (n.relatedLeadId) {
                    onSelectLead(n.relatedLeadId);
                    onClose();
                  }
                }}
                className={`p-3.5 rounded-xl transition-colors cursor-pointer flex gap-3 relative group ${
                  n.status === 'UNREAD' ? 'bg-indigo-50/40 hover:bg-indigo-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="mt-0.5 w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-2xs flex items-center justify-center shrink-0">
                  {getIcon(n.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-900 truncate">{n.title}</h4>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                  {(n.actionUrl || n.relatedLeadId) && (
                    <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-indigo-600 group-hover:text-indigo-700">
                      <span>
                        {n.actionUrl?.startsWith('/billing/invoices')
                          ? 'View Invoice'
                          : n.actionUrl?.startsWith('/billing')
                            ? 'View Billing Plan'
                            : n.actionUrl?.startsWith('/follow-ups')
                              ? 'View Follow-ups'
                              : n.actionUrl?.startsWith('/proposals')
                                ? 'View Proposals'
                                : 'View Lead Details'}
                      </span>
                      <ArrowRight className="w-3 h-3" />
                    </div>
                  )}
                </div>
                {n.status === 'UNREAD' && (
                  <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0 self-center" />
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
};
