import React, { useEffect, useState } from 'react';
import { Download, Loader2, Save, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { LANGUAGE_OPTIONS } from '../lib/i18n.ts';
import { formatDate, triggerFileDownload } from '../lib/format.ts';
import type { LanguageCode, UserProfile } from '../types/verification.ts';

function RequireAuthNotice({ navigate }: { navigate: (p: string) => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold text-[#D9DEE7]">Sign in required</h1>
      <p className="mt-2 text-sm text-[#929BAD]">Please log in to manage your profile and settings.</p>
      <button
        type="button"
        onClick={() => navigate('/login')}
        className="mt-6 rounded-lg bg-[#D9A441] px-6 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] cursor-pointer"
      >
        Login
      </button>
    </div>
  );
}

export const ProfilePage: React.FC = () => {
  const { user, authLoading, navigate, showToast, setLanguage } = useApp();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>('en');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    authFetch('/api/profile')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.profile) {
          setProfile(data.profile);
          setDisplayName(data.profile.displayName || user.displayName || '');
          setPreferredLanguage(data.profile.preferredLanguage || 'en');
        }
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#D9A441]" />
      </div>
    );
  }
  if (!user) return <RequireAuthNotice navigate={navigate} />;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ displayName, preferredLanguage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Update failed.');
      setProfile(data.profile);
      setLanguage(preferredLanguage);
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Account</p>
      <h1 className="mt-1 text-3xl font-bold text-[#D9DEE7]">User Profile</h1>

      <form onSubmit={handleSave} className="mt-8 rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-b border-white/[0.07] pb-5">
          <div>
            <p className="text-xs text-[#929BAD]">Email</p>
            <p className="mt-1 text-sm font-medium text-[#D9DEE7]">{user.email}</p>
          </div>
          <div>
            <p className="text-xs text-[#929BAD]">Member since</p>
            <p className="mt-1 text-sm font-medium text-[#D9DEE7]">
              {profile ? formatDate(profile.createdAt) : '—'}
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="prof-name" className="block text-xs font-medium text-[#D9DEE7]">
            Display name
          </label>
          <input
            id="prof-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={80}
            className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] focus:border-[#D9A441] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="prof-lang" className="block text-xs font-medium text-[#D9DEE7]">
            Preferred report explanation language
          </label>
          <select
            id="prof-lang"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
            className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] focus:border-[#D9A441] focus:outline-none"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.native} ({opt.label})
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D9A441] px-5 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] disabled:opacity-60 cursor-pointer"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>Save Changes</span>
        </button>
      </form>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { user, authLoading, navigate, showToast, language, setLanguage } = useApp();
  const [retentionDays, setRetentionDays] = useState<number>(90);
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (!user) return;
    authFetch('/api/profile')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.profile?.retentionDays) {
          setRetentionDays(data.profile.retentionDays);
        }
      })
      .catch(() => {});
  }, [user]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#D9A441]" />
      </div>
    );
  }
  if (!user) return <RequireAuthNotice navigate={navigate} />;

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ preferredLanguage: language, retentionDays }),
      });
      if (!res.ok) throw new Error('Save failed');
      showToast('Settings saved.', 'success');
    } catch {
      showToast('Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportAll = async () => {
    try {
      const res = await authFetch('/api/verifications');
      const data = await res.json();
      if (!res.ok) throw new Error('Failed');
      triggerFileDownload(
        'truthguard-history.json',
        JSON.stringify(data.items ?? [], null, 2),
        'application/json;charset=utf-8',
      );
      showToast('Verification history exported.', 'success');
    } catch {
      showToast('Unable to export records.', 'error');
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      const res = await authFetch('/api/profile/data', { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error('Failed');
      setConfirmClear(false);
      showToast(`Deleted ${data.clearedCount ?? 0} verification record(s).`, 'success');
    } catch {
      showToast('Unable to delete records.', 'error');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <div>
        <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Preferences &amp; Privacy</p>
        <h1 className="mt-1 text-3xl font-bold text-[#D9DEE7]">Settings</h1>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 space-y-5">
        <h2 className="text-base font-semibold text-[#D9DEE7]">Language &amp; Data Retention</h2>

        <div>
          <p className="text-xs font-medium text-[#D9DEE7]">Default interface &amp; explanation language</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLanguage(opt.code)}
                className={`rounded-lg border px-4 py-2 text-xs font-medium cursor-pointer ${
                  language === opt.code
                    ? 'border-[#D9A441] bg-[#D9A441]/15 text-[#F2CB79]'
                    : 'border-white/[0.12] text-[#929BAD] hover:text-[#D9DEE7]'
                }`}
              >
                {opt.native}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="retention-select" className="block text-xs font-medium text-[#D9DEE7]">
            File &amp; history retention preference
          </label>
          <select
            id="retention-select"
            value={retentionDays}
            onChange={(e) => setRetentionDays(Number(e.target.value))}
            className="mt-1.5 w-full sm:w-64 rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] focus:border-[#D9A441] focus:outline-none"
          >
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
            <option value={365}>365 days</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleSaveSettings}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D9A441] px-5 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] disabled:opacity-60 cursor-pointer"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>Save Preferences</span>
        </button>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#D9DEE7]">Privacy Controls</h2>
        <p className="text-xs leading-relaxed text-[#929BAD]">
          Export your verification history or permanently remove saved records from your account. Uploaded media files are never retained permanently or shared with third parties.
        </p>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={handleExportAll}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.14] px-4 py-2 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export All Records (JSON)</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E45D65]/40 px-4 py-2 text-xs font-medium text-[#E45D65] hover:bg-[#E45D65]/10 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete All History</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-[#E45D65]/50 bg-[#E45D65]/10 px-3 py-2">
              <span className="text-xs text-[#E45D65]">Delete all saved reports?</span>
              <button
                type="button"
                disabled={clearing}
                onClick={handleClearAll}
                className="rounded bg-[#E45D65] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
              >
                {clearing ? 'Deleting…' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="text-xs text-[#D9DEE7] hover:underline cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
