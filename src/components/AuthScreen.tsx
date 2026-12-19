import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Globe,
  HelpCircle,
  Lock,
  Mail,
  Mic,
  Music2,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AppConfig, PrivateProfile } from '../shared/types';
import { apiRequest, ASSETS } from '../lib/api';

interface AuthScreenProps {
  config: AppConfig;
  hasManager: boolean;
  onAuthenticated: (token: string, user: PrivateProfile, isNewSignup: boolean) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

export function AuthScreen({
  config,
  hasManager,
  onAuthenticated,
  onToast,
}: AuthScreenProps) {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>(hasManager ? 'login' : 'register');
  const [agreementAccepted, setAgreementAccepted] = useState(true);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [claimManager, setClaimManager] = useState(!hasManager);

  const [displayName, setDisplayName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreementAccepted) {
      onToast('Please agree to the User Agreement and Privacy Policy first.', 'err');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: PrivateProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email: identifier,
            password,
            displayName,
            agreementAccepted: true,
            claimManager: !hasManager && claimManager,
          }),
        });
        onAuthenticated(res.token, res.user, true);
      } else {
        const res = await apiRequest<{ token: string; user: PrivateProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            identifier,
            password,
            agreementAccepted: true,
          }),
        });
        onAuthenticated(res.token, res.user, !res.user.profileCompleted);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Sign in failed. Please try again.', 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-white flex flex-col justify-between relative overflow-hidden">
      {/* Top mint-green party sky hero matching Pic no 1 */}
      <div className="relative w-full bg-gradient-to-b from-[#d9fbe6] via-[#ebfdf2] to-white pt-5 pb-12 px-5 md:px-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={ASSETS.emblem}
              alt="PAK PARTY"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover ring-2 ring-[#d4af37]/70 shadow-sm"
            />
            <span className="font-display text-lg font-bold tracking-wider text-[#05261f]">
              PAK PARTY
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowFeedback(true)}
            className="text-sm font-medium text-[#374151] hover:text-[#05261f] flex items-center gap-1.5 min-h-[40px] px-3 rounded-full hover:bg-black/5"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Feedback</span>
          </button>
        </div>

        {/* Illustrated Party Scene Banner */}
        <div className="max-w-5xl mx-auto mt-10 md:mt-14 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div className="flex flex-col items-center md:items-start text-center md:text-left space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 border border-[#22c55e]/30 text-[#0b5c34] text-xs font-semibold shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#16a34a]" />
              <span>Live 8-Seat Voice Rooms · Real Gifting</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#05261f] leading-tight">
                PAK PARTY
              </h1>
              <p className="text-xl sm:text-2xl font-bold text-[#16a34a] tracking-tight">
                Endless Voice Party Frenzy
              </p>
              <p className="text-sm sm:text-base text-[#4b5563] max-w-md leading-relaxed">
                Jump into chill emerald-and-gold voice rooms, meet friends across Pakistan &amp;
                worldwide, and send dazzling virtual gifts.
              </p>
            </div>

            {/* Primary Login Actions matching Pic no 1 */}
            <div className="w-full max-w-sm space-y-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setShowAuthModal(true);
                }}
                className="w-full min-h-[54px] rounded-full party-btn shadow-lg shadow-[#22c55e]/25 flex items-center justify-center gap-3 text-base font-bold px-6"
              >
                <span className="w-7 h-7 rounded-full bg-white text-[#16a34a] flex items-center justify-center font-extrabold text-sm shadow-xs">
                  G
                </span>
                <span>Login with Google</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setShowAuthModal(true);
                }}
                className="w-full min-h-[50px] rounded-full bg-[#05261f] text-[#f4d878] hover:bg-[#083329] transition flex items-center justify-center gap-2 text-sm font-bold px-6 border border-[#d4af37]/40"
              >
                <Mail className="w-4 h-4" />
                <span>Create Account with Gmail</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onToast('Facebook Login is coming soon. Please use Google / Gmail login.', 'ok')
                }
                className="w-full min-h-[50px] rounded-full bg-white border border-gray-200 text-[#1f2937] hover:bg-gray-50 transition flex items-center justify-center gap-3 text-sm font-semibold px-6 shadow-xs"
              >
                <span className="w-6 h-6 rounded-full bg-[#1877F2] text-white flex items-center justify-center font-bold text-sm">
                  f
                </span>
                <span>Login with Facebook</span>
              </button>

              <div className="flex items-center justify-center pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onToast('Phone OTP login is coming soon. Please continue with Gmail.', 'ok')
                  }
                  className="text-xs font-medium text-[#6b7280] hover:text-[#05261f] px-4 py-2"
                >
                  More
                </button>
              </div>
            </div>
          </div>

          {/* Right visual party illustration card */}
          <div className="hidden md:flex justify-center relative">
            <div className="relative w-full max-w-md aspect-[4/4.3] rounded-[2rem] overflow-hidden shadow-2xl border-4 border-white ring-1 ring-[#d4af37]/30 bg-[#05261f]">
              <img
                src={ASSETS.heroBanner}
                alt="PAK PARTY Live Voice Party"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#05261f]/90 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between text-white">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-full bg-[#22c55e] flex items-center justify-center shadow-lg">
                    <Mic className="w-5 h-5 text-white" />
                  </span>
                  <div>
                    <p className="font-bold text-sm">8-Seat Live Rooms</p>
                    <p className="text-xs text-[#d4f5e0]">Voice chat &amp; 16 luxury gifts</p>
                  </div>
                </div>
                <Music2 className="w-6 h-6 text-[#f4d878]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Agreement Line matching Pic no 1 */}
      <footer className="w-full bg-white py-5 px-6 text-center">
        <label className="inline-flex items-start sm:items-center justify-center gap-2 text-xs text-[#6b7280] cursor-pointer max-w-lg mx-auto">
          <input
            type="checkbox"
            checked={agreementAccepted}
            onChange={(e) => setAgreementAccepted(e.target.checked)}
            className="mt-0.5 sm:mt-0 w-4 h-4 rounded accent-[#22c55e]"
          />
          <span>
            Login means that you agree to the{' '}
            <button
              type="button"
              onClick={() => setShowPolicyModal(true)}
              className="text-[#16a34a] font-semibold underline underline-offset-2"
            >
              Privacy Policy
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => setShowPolicyModal(true)}
              className="text-[#16a34a] font-semibold underline underline-offset-2"
            >
              User Agreement
            </button>
            .
          </span>
        </label>
        <p className="mt-2 text-[11px] text-[#9ca3af] flex items-center justify-center gap-1.5">
          <Globe className="w-3 h-3" />
          <span>Coins only via Google Play Billing · Diamonds stay in-app · No cash exchange</span>
        </p>
      </footer>

      {/* Google / Gmail Sign-In & Registration Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#05261f]">
                  {mode === 'login' ? 'Sign in with Google / Gmail' : 'Create PAK PARTY Account'}
                </h2>
                <p className="text-xs text-[#6b7280] mt-0.5">
                  {mode === 'login'
                    ? 'Enter your Gmail or User ID to jump straight into Party.'
                    : 'After signup you will go straight to Edit Profile.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 p-1 bg-gray-100 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`min-h-[42px] rounded-lg text-sm font-bold transition ${
                  mode === 'login' ? 'bg-white text-[#05261f] shadow-xs' : 'text-gray-500'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`min-h-[42px] rounded-lg text-sm font-bold transition ${
                  mode === 'register' ? 'bg-white text-[#05261f] shadow-xs' : 'text-gray-500'
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Display Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      dir="auto"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your party name"
                      className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#22c55e] focus:outline-none text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {mode === 'login' ? 'Gmail or User ID' : 'Gmail Address'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={mode === 'register' ? 'email' : 'text'}
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#22c55e] focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#22c55e] focus:outline-none text-sm"
                  />
                </div>
              </div>

              {mode === 'register' && !hasManager && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer text-xs text-amber-900">
                  <input
                    type="checkbox"
                    checked={claimManager}
                    onChange={(e) => setClaimManager(e.target.checked)}
                    className="mt-0.5 accent-[#16a34a]"
                  />
                  <span>
                    <strong>Initialize as first Manager</strong> — Zero free Coins, zero free VIP,
                    and zero free frames are granted.
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[50px] rounded-full party-btn text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{busy ? 'Please wait...' : mode === 'login' ? 'Enter PAK PARTY' : 'Continue to Edit Profile'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Privacy Policy & User Agreement Modal */}
      {showPolicyModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#05261f] font-bold">
                <ShieldCheck className="w-5 h-5 text-[#16a34a]" />
                <h3>User Agreement &amp; Privacy</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPolicyModal(false)}
                className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2.5 text-sm text-gray-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0 mt-0.5" />
                <span>Coins are purchased strictly via official Google Play Billing.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0 mt-0.5" />
                <span>Diamonds remain inside PAK PARTY for frames &amp; entries (no cash payout).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0 mt-0.5" />
                <span>Zero free Coins, VIP, or purchasable frames for Managers or Super Admins.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0 mt-0.5" />
                <span>Respectful community: no minors, illegal content, or private scams.</span>
              </li>
            </ul>
            <p className="text-xs text-gray-500 pt-2 border-t" dir="rtl">
              {config.currencyNoteUr}
            </p>
            <button
              type="button"
              onClick={() => {
                setAgreementAccepted(true);
                setShowPolicyModal(false);
              }}
              className="w-full min-h-[46px] rounded-full party-btn font-bold text-sm"
            >
              I Agree
            </button>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {showFeedback && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-[#05261f]">Send Feedback</h3>
              <button
                type="button"
                onClick={() => setShowFeedback(false)}
                className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Report a login issue or share a suggestion..."
              className="w-full rounded-xl border border-gray-200 p-3 text-sm focus:border-[#22c55e] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setFeedbackText('');
                setShowFeedback(false);
                onToast('Thank you! Your feedback has been noted.', 'ok');
              }}
              className="w-full min-h-[44px] rounded-full party-btn font-bold text-sm"
            >
              Submit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
