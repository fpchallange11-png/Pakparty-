import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { PrivateProfile } from '../shared/types';
import { apiRequest } from '../lib/api';

interface EditProfileViewProps {
  currentUser: PrivateProfile;
  isFirstSetup?: boolean;
  onBack: () => void;
  onSaved: (user: PrivateProfile, enterParty: boolean) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

type EditableField = 'displayName' | 'age' | 'gender' | 'height' | 'weight' | 'language' | 'bio';

const FIELD_META: Array<{ key: EditableField; label: string; placeholder: string; type?: 'number' | 'select' }> = [
  { key: 'displayName', label: 'Name', placeholder: 'Enter your display name' },
  { key: 'age', label: 'Age', placeholder: '19', type: 'number' },
  { key: 'gender', label: 'Gender', placeholder: 'Select gender', type: 'select' },
  { key: 'height', label: 'Height', placeholder: 'e.g. 172 cm / 5\'8"' },
  { key: 'weight', label: 'Weight', placeholder: 'e.g. 64 kg' },
  { key: 'language', label: 'Language', placeholder: 'English / Urdu / Hindi' },
  { key: 'bio', label: 'Signature', placeholder: 'Write a short bio or mood...' },
];

export function EditProfileView({
  currentUser,
  isFirstSetup = false,
  onBack,
  onSaved,
  onToast,
}: EditProfileViewProps) {
  const [photos, setPhotos] = useState<string[]>(currentUser.photos ?? []);
  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [age, setAge] = useState<string>(currentUser.age ? String(currentUser.age) : '');
  const [gender, setGender] = useState(currentUser.gender ?? '');
  const [height, setHeight] = useState(currentUser.height ?? '');
  const [weight, setWeight] = useState(currentUser.weight ?? '');
  const [language, setLanguage] = useState(currentUser.language || 'English');
  const [bio, setBio] = useState(currentUser.bio ?? '');
  const [editingField, setEditingField] = useState<EditableField | null>(null);
  const [draftVal, setDraftVal] = useState('');
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const targetSlotRef = useRef<number>(0);

  function getValue(key: EditableField): string {
    switch (key) {
      case 'displayName':
        return displayName;
      case 'age':
        return age ? `${age} Years Old` : '';
      case 'gender':
        return gender;
      case 'height':
        return height;
      case 'weight':
        return weight;
      case 'language':
        return language;
      case 'bio':
        return bio;
    }
  }

  function openFieldEditor(key: EditableField) {
    setEditingField(key);
    if (key === 'displayName') setDraftVal(displayName);
    else if (key === 'age') setDraftVal(age);
    else if (key === 'gender') setDraftVal(gender || 'Male');
    else if (key === 'height') setDraftVal(height);
    else if (key === 'weight') setDraftVal(weight);
    else if (key === 'language') setDraftVal(language);
    else setDraftVal(bio);
  }

  function applyFieldDraft() {
    if (!editingField) return;
    if (editingField === 'displayName') {
      if (draftVal.trim().length < 2) {
        onToast('Name must be at least 2 characters.', 'err');
        return;
      }
      setDisplayName(draftVal.trim());
    } else if (editingField === 'age') {
      const n = Number(draftVal);
      if (draftVal.trim() && (!Number.isFinite(n) || n < 13 || n > 99)) {
        onToast('Age must be between 13 and 99.', 'err');
        return;
      }
      setAge(draftVal.trim());
    } else if (editingField === 'gender') {
      setGender(draftVal);
    } else if (editingField === 'height') {
      setHeight(draftVal.trim());
    } else if (editingField === 'weight') {
      setWeight(draftVal.trim());
    } else if (editingField === 'language') {
      setLanguage(draftVal.trim());
    } else {
      setBio(draftVal.trim());
    }
    setEditingField(null);
  }

  function triggerPhotoPick(slotIndex: number) {
    targetSlotRef.current = slotIndex;
    fileInputRef.current?.click();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please choose an image file.', 'err');
      return;
    }
    if (file.size > 900_000) {
      onToast('Image must be smaller than 900 KB.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      setPhotos((prev) => {
        const next = [...prev];
        if (targetSlotRef.current < next.length) {
          next[targetSlotRef.current] = result;
        } else {
          next.push(result);
        }
        return next.slice(0, 6);
      });
    };
    reader.readAsDataURL(file);
  }

  function removePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSave() {
    if (displayName.trim().length < 2) {
      onToast('Display name is required.', 'err');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: displayName.trim(),
          age: age.trim() ? Number(age) : null,
          gender: gender.trim(),
          height: height.trim(),
          weight: weight.trim(),
          language: language.trim() || 'English',
          bio: bio.trim(),
          photos,
          profileCompleted: true,
        }),
      });
      onToast('Profile saved!', 'ok');
      onSaved(res.user, isFirstSetup);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save profile.', 'err');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-[#111827] pb-24">
      {/* Top Bar matching Pic no 2 */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-gray-100">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
            aria-label="Back"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-base font-bold text-[#111827]">Edit Profile</h1>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="text-sm font-bold text-[#16a34a] hover:text-[#15803d] px-2 min-h-[40px] disabled:opacity-50"
          >
            {saving ? 'Saving...' : isFirstSetup ? 'Next' : 'Save'}
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5 space-y-7">
        {/* 3x2 Photo Grid matching Pic no 2 */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 6 }, (_, idx) => {
            const url = photos[idx];
            return (
              <div
                key={idx}
                className={`relative aspect-square rounded-2xl overflow-hidden transition ${
                  url
                    ? 'bg-gray-100 border border-gray-200'
                    : 'bg-gray-50 border-2 border-dashed border-gray-200 hover:border-[#22c55e]/60'
                }`}
              >
                {url ? (
                  <>
                    <button
                      type="button"
                      onClick={() => triggerPhotoPick(idx)}
                      className="w-full h-full block"
                    >
                      <img
                        src={url}
                        alt={`Photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/75"
                      aria-label="Remove photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => triggerPhotoPick(idx)}
                    className="w-full h-full flex items-center justify-center text-gray-300 hover:text-[#22c55e]"
                    aria-label={idx === 0 ? 'Upload Avatar' : 'Add Photo'}
                  >
                    <Plus className="w-8 h-8 stroke-[1.75]" />
                  </button>
                )}

                {idx === 0 && (
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] font-semibold">
                    Avatar
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Basic Information Section matching Pic no 2 */}
        <section className="space-y-1">
          <h2 className="text-base font-bold text-[#111827] pb-2">Basic Information</h2>

          <div className="divide-y divide-gray-100">
            {/* Name Row */}
            <button
              type="button"
              onClick={() => openFieldEditor('displayName')}
              className="w-full min-h-[56px] flex items-center gap-4 text-left hover:bg-gray-50/70 transition"
            >
              <span className="w-24 text-sm text-[#9ca3af] shrink-0">Name</span>
              <span className="flex-1 text-sm font-medium text-[#111827] truncate" dir="auto">
                {displayName || 'Tap to set name'}
              </span>
              <ChevronRight className="w-5 h-5 text-gray-300 shrink-0" />
            </button>

            {/* ID Row (read-only) */}
            <div className="w-full min-h-[56px] flex items-center gap-4">
              <span className="w-24 text-sm text-[#9ca3af] shrink-0">ID</span>
              <span className="flex-1 text-sm font-mono font-medium text-[#111827]">
                {currentUser.id}
              </span>
            </div>

            {/* Remaining Editable Rows */}
            {FIELD_META.filter((f) => f.key !== 'displayName').map((field) => {
              const val = getValue(field.key);
              return (
                <button
                  key={field.key}
                  type="button"
                  onClick={() => openFieldEditor(field.key)}
                  className="w-full min-h-[56px] flex items-center gap-4 text-left hover:bg-gray-50/70 transition py-2"
                >
                  <span className="w-24 text-sm text-[#9ca3af] shrink-0">{field.label}</span>
                  <span
                    className={`flex-1 text-sm font-medium line-clamp-2 ${
                      val ? 'text-[#111827]' : 'text-gray-300'
                    }`}
                    dir="auto"
                  >
                    {val || field.placeholder}
                  </span>
                  <ChevronRight className="w-5 h-5 text-gray-300 shrink-0" />
                </button>
              );
            })}
          </div>
        </section>

        <div className="pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="w-full min-h-[52px] rounded-full party-btn font-bold text-sm shadow-lg shadow-[#22c55e]/20 disabled:opacity-50"
          >
            {saving
              ? 'Saving Profile...'
              : isFirstSetup
                ? 'Save & Enter Party Rooms'
                : 'Save Changes'}
          </button>
        </div>
      </main>

      {/* Field Editor Modal */}
      {editingField && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111827]">
                Edit {FIELD_META.find((f) => f.key === editingField)?.label}
              </h3>
              <button
                type="button"
                onClick={() => setEditingField(null)}
                className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingField === 'gender' ? (
              <div className="grid grid-cols-3 gap-2">
                {['Male', 'Female', 'Other'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setDraftVal(g)}
                    className={`min-h-[46px] rounded-xl border text-sm font-semibold transition ${
                      draftVal === g
                        ? 'border-[#22c55e] bg-[#ecfdf3] text-[#15803d]'
                        : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            ) : editingField === 'bio' ? (
              <textarea
                rows={4}
                maxLength={200}
                dir="auto"
                value={draftVal}
                onChange={(e) => setDraftVal(e.target.value)}
                placeholder="Write something about yourself..."
                className="w-full rounded-xl border border-gray-200 p-3 text-sm focus:border-[#22c55e] focus:outline-none"
              />
            ) : editingField === 'language' ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={draftVal}
                  onChange={(e) => setDraftVal(e.target.value)}
                  className="w-full min-h-[46px] px-4 rounded-xl border border-gray-200 text-sm focus:border-[#22c55e] focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  {['English', 'Urdu', 'Hindi', 'Punjabi', 'Arabic'].map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setDraftVal(lang)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                        draftVal === lang
                          ? 'border-[#22c55e] bg-[#ecfdf3] text-[#15803d]'
                          : 'border-gray-200 text-gray-600'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <input
                type={editingField === 'age' ? 'number' : 'text'}
                min={editingField === 'age' ? 13 : undefined}
                max={editingField === 'age' ? 99 : undefined}
                dir="auto"
                value={draftVal}
                onChange={(e) => setDraftVal(e.target.value)}
                placeholder={FIELD_META.find((f) => f.key === editingField)?.placeholder}
                className="w-full min-h-[46px] px-4 rounded-xl border border-gray-200 text-sm focus:border-[#22c55e] focus:outline-none"
              />
            )}

            <button
              type="button"
              onClick={applyFieldDraft}
              className="w-full min-h-[48px] rounded-full party-btn text-sm font-bold"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
