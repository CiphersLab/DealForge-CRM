'use client';

import React, { useState } from 'react';
import { useCRM } from '../../context/CRMContext';
import { Modal } from '../common/Modal';
import { Avatar } from '../common/Avatar';
import { UserCheck } from 'lucide-react';

export const AssignLeadModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  leadId: string | null;
}> = ({ isOpen, onClose, leadId }) => {
  const { leads, users, reassignLead } = useCRM();
  const lead = leads.find((l) => l.id === leadId);

  const [selectedUserId, setSelectedUserId] = useState(lead?.assignedToId || users[1]?.id || users[0]?.id);
  const [reason, setReason] = useState('Workload balancing and industry expertise match.');

  if (!isOpen || !lead) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;

    reassignLead(lead.id, selectedUserId, reason);
    onClose();
  };

  const salesTeam = users.filter((u) => u.status === 'ACTIVE');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reassign Deal: ${lead.leadNumber}`}
      subtitle="Transfer deal ownership, notify the salesperson, and record an audit log"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">Select Sales Representative</label>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {salesTeam.map((u) => (
              <div
                key={u.id}
                onClick={() => setSelectedUserId(u.id)}
                className={`p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between ${
                  selectedUserId === u.id
                    ? 'border-indigo-600 bg-indigo-50/60 shadow-xs'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={u.name} avatarUrl={u.avatar} size="sm" />
                  <div>
                    <p className="text-xs font-bold text-slate-900">{u.name}</p>
                    <p className="text-[11px] text-slate-500">{u.timezone} • {u.role}</p>
                  </div>
                </div>
                {selectedUserId === u.id && (
                  <span className="w-2 h-2 rounded-full bg-indigo-600" />
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Reassignment</label>
          <textarea
            rows={2}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Account executive expertise in enterprise fintech and UK timezone alignment"
            className="w-full text-xs rounded-xl border border-slate-200 p-2.5 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Confirm Reassignment</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
