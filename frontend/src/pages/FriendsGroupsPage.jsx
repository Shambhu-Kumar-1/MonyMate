import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Users, Mail, Link2, Copy, Check, Pencil, Trash2, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function FriendsGroupsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [friendEmail, setFriendEmail] = useState('');
  const [groupName, setGroupName] = useState('');
  const [selectedFriends, setSelectedFriends] = useState([]);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedGroupId, setCopiedGroupId] = useState('');
  const [editingGroupId, setEditingGroupId] = useState('');
  const [editingName, setEditingName] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const { data: friendsData } = useQuery({
    queryKey: ['friends'],
    queryFn: async () => (await api.get('/friends')).data,
  });

  const { data: groupsData } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => (await api.get('/groups')).data,
  });

  const { data: invitesData } = useQuery({
    queryKey: ['invites'],
    queryFn: async () => (await api.get('/invites')).data,
  });

  const inviteByEmail = useMutation({
    mutationFn: (email) => api.post('/invites/email', { email }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['friends'] });
      queryClient.invalidateQueries({ queryKey: ['invites'] });
      setFriendEmail('');
      if (res.data.inviteUrl) setShareUrl(res.data.inviteUrl);
      setFeedback({ type: 'ok', text: res.data.message });
    },
    onError: (err) => {
      setFeedback({ type: 'err', text: err.response?.data?.message || 'Could not send invite' });
    },
  });

  const generateLink = useMutation({
    mutationFn: (groupId) => api.post('/invites/link', groupId ? { groupId } : {}),
    onSuccess: async (res, groupId) => {
      queryClient.invalidateQueries({ queryKey: ['invites'] });
      const url = res.data.inviteUrl;
      setShareUrl(url);
      if (groupId) {
        await navigator.clipboard.writeText(url).catch(() => {});
        setCopiedGroupId(groupId);
        setTimeout(() => setCopiedGroupId(''), 2500);
        setFeedback({ type: 'ok', text: 'Group join link copied! Send it to anyone to join.' });
      } else {
        setFeedback({ type: 'ok', text: 'Shareable invite link generated!' });
      }
    },
  });

  const createGroup = useMutation({
    mutationFn: (payload) => api.post('/groups', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      setGroupName('');
      setSelectedFriends([]);
      setFeedback({ type: 'ok', text: 'Group created!' });
    },
    onError: (err) => {
      setFeedback({ type: 'err', text: err.response?.data?.message || 'Could not create group' });
    },
  });

  const renameGroup = useMutation({
    mutationFn: ({ groupId, name }) => api.patch(`/groups/${groupId}`, { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      setEditingGroupId('');
      setEditingName('');
      setFeedback({ type: 'ok', text: 'Event renamed!' });
    },
    onError: (err) => {
      setFeedback({ type: 'err', text: err.response?.data?.message || 'Could not rename event' });
    },
  });

  const deleteGroup = useMutation({
    mutationFn: (groupId) => api.delete(`/groups/${groupId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['invites'] });
      setFeedback({ type: 'ok', text: 'Event deleted!' });
    },
    onError: (err) => {
      setFeedback({ type: 'err', text: err.response?.data?.message || 'Could not delete event' });
    },
  });

  const copyLink = async (url) => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const friends = friendsData?.friends || [];
  const groups = groupsData?.groups || [];
  const invites = invitesData?.invites || [];

  const toggleMember = (id) => {
    setSelectedFriends((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Friends, Invites & Groups
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Add friends by email, send pending invites, or share an invite link
        </p>
      </div>

      {feedback.text && (
        <div
          className={`p-3.5 rounded-2xl text-sm font-medium ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Friends & Invites Card */}
        <div className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <UserPlus className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-slate-900">Invite or Add Friend</h2>
            </div>
            <button
              type="button"
              onClick={() => generateLink.mutate()}
              disabled={generateLink.isPending}
              className="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              Get Invite Link
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              inviteByEmail.mutate(friendEmail);
            }}
            className="flex gap-2"
          >
            <input
              type="email"
              required
              placeholder="friend@example.com"
              value={friendEmail}
              onChange={(e) => setFriendEmail(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
            />
            <button
              type="submit"
              disabled={inviteByEmail.isPending}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 text-white text-sm font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              Invite
            </button>
          </form>

          {shareUrl && (
            <div className="p-3 rounded-2xl bg-teal-50/80 border border-teal-200 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-teal-900 truncate">{shareUrl}</span>
              <button
                type="button"
                onClick={() => copyLink(shareUrl)}
                className="px-3 py-1 rounded-full bg-teal-600 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Your Friends ({friends.length})
            </h3>
            {friends.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">No friends added yet</p>
            ) : (
              friends.map((f) => (
                <div
                  key={f._id}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-[#f8fafc] border border-slate-200/60"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {(f.name || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">{f.name}</p>
                    <p className="text-xs text-slate-500 truncate">{f.email}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {invites.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Sent Invites
              </h3>
              {invites.slice(0, 5).map((inv) => (
                <div
                  key={inv._id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[#f8fafc] text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-800">
                      {inv.email || `Share Link (${inv.code})`}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Status: <span className="capitalize">{inv.status}</span>
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      inv.status === 'accepted'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Groups Card */}
        <div className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="font-bold text-slate-900">Groups</h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              createGroup.mutate({ name: groupName, memberIds: selectedFriends });
            }}
            className="space-y-3"
          >
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Goa Trip, Flat 302..."
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
              />
              <button
                type="submit"
                disabled={createGroup.isPending}
                className="px-5 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
              >
                Create
              </button>
            </div>

            {friends.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {friends.map((f) => {
                  const active = selectedFriends.includes(f._id);
                  return (
                    <button
                      type="button"
                      key={f._id}
                      onClick={() => toggleMember(f._id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition ${
                        active
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            )}
          </form>

          <div className="space-y-2.5">
            {groups.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">No groups yet</p>
            ) : (
              groups.map((g) => {
                const isOwner = (g.createdBy?._id || g.createdBy) === user?._id;
                const isEditing = editingGroupId === g._id;
                return (
                  <div
                    key={g._id}
                    className="p-4 rounded-2xl bg-[#f8fafc] border border-slate-200/60 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            renameGroup.mutate({ groupId: g._id, name: editingName });
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            required
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="px-3 py-1 rounded-lg border border-teal-300 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                          />
                          <button
                            type="submit"
                            disabled={renameGroup.isPending}
                            className="px-3 py-1 rounded-lg bg-teal-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingGroupId('')}
                            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </form>
                      ) : (
                        <p className="font-bold text-sm text-slate-900">{g.name}</p>
                      )}
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        Members: {g.members.map((m) => m.name).join(', ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => generateLink.mutate(g._id)}
                        className="px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                      >
                        {copiedGroupId === g._id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-teal-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3.5 h-3.5" />
                            Join Link
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingGroupId(g._id);
                          setEditingName(g.name);
                        }}
                        title="Rename event"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete "${g.name}"?`)) {
                              deleteGroup.mutate(g._id);
                            }
                          }}
                          title="Delete event (Creator only)"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
