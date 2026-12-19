import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Eraser,
  PenTool,
  Radio,
  Save,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  ConnectionMode,
  GlyphDto,
  PaperDisplaySettings,
  StrokePoint,
  UpdatePreferencesRequest,
  UserDto,
} from '../api/types';
import type { WsStatus } from '../api/ws';

interface SettingsModalProps {
  open: boolean;
  initialTab?: 'preferences' | 'calibration' | 'studio';
  user: UserDto | null;
  glyphs: GlyphDto[];
  connectionMode: ConnectionMode;
  wsStatus: WsStatus;
  paperSettings: PaperDisplaySettings;
  onClose: () => void;
  onSavePreferences: (body: UpdatePreferencesRequest) => Promise<void>;
  onSaveGlyphs: (glyphs: GlyphDto[], complete: boolean) => Promise<void>;
  onSwitchMode: (mode: ConnectionMode) => Promise<void>;
  onUpdatePaperSettings: (next: PaperDisplaySettings) => void;
}

const CALIBRATION_CHARS = Array.from('abcdefghijklmnopqrstuvwxyzçğıöşüABCDEFGHIJKLMNOPQRSTUVWXYZÇĞİÖŞÜ0123456789+-=×÷.,!?()/');

export function SettingsModal({
  open,
  initialTab = 'preferences',
  user,
  glyphs,
  connectionMode,
  wsStatus,
  paperSettings,
  onClose,
  onSavePreferences,
  onSaveGlyphs,
  onSwitchMode,
  onUpdatePaperSettings,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'preferences' | 'calibration' | 'studio'>(initialTab);
  const [language, setLanguage] = useState(user?.language ?? 'en');
  const [level, setLevel] = useState(user?.level ?? 'orta');
  const [feedbackStyle, setFeedbackStyle] = useState(user?.feedbackStyle ?? 'puf_nokta');
  const [saving, setSaving] = useState(false);

  // Calibration pad state
  const [selectedChar, setSelectedChar] = useState('a');
  const [sampleNo, setSampleNo] = useState<1 | 2>(1);
  const [strokes, setStrokes] = useState<StrokePoint[][]>([]);
  const activeStrokeRef = useRef<StrokePoint[] | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setLanguage(user?.language ?? 'en');
      setLevel(user?.level ?? 'orta');
      setFeedbackStyle(user?.feedbackStyle ?? 'puf_nokta');
      setSavedNotice(null);
    }
  }, [open, initialTab, user]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Baseline guide
    ctx.strokeStyle = 'rgba(17,17,17,0.14)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(20, 140);
    ctx.lineTo(canvas.width - 20, 140);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const stroke of strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0], stroke[0][1]);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i][0], stroke[i][1]);
      }
      ctx.stroke();
    }
  }, [strokes, tab, open]);

  if (!open) return null;

  const handleSavePrefs = async () => {
    setSaving(true);
    try {
      await onSavePreferences({ language, level, feedbackStyle });
      setSavedNotice('Preferences saved.');
      setTimeout(() => setSavedNotice(null), 2200);
    } finally {
      setSaving(false);
    }
  };

  const getPadPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    const y = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, e.pressure || 0.5];
  };

  const handlePadDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPadPoint(e);
    activeStrokeRef.current = [pt];
    setStrokes((prev) => [...prev, [pt]]);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    const pt = getPadPoint(e);
    activeStrokeRef.current.push(pt);
    // Kopyayı şimdi al: React güncellemeyi sonra çalıştırdığında kalem kalkmış ve ref null olmuş olabilir
    const current = [...activeStrokeRef.current];
    setStrokes((prev) => {
      const next = [...prev];
      next[next.length - 1] = current;
      return next;
    });
  };

  const handlePadUp = () => {
    activeStrokeRef.current = null;
  };

  const handleSaveGlyphSample = async (complete: boolean) => {
    if (strokes.length === 0 && !complete) return;
    setSaving(true);
    try {
      const glyphList: GlyphDto[] =
        strokes.length > 0
          ? [
              {
                ch: selectedChar,
                sampleNo,
                data: { points: strokes.map(line=>line.filter((_,i)=>i===line.length-1||i%Math.max(1,Math.ceil(line.length/60))===0)) },
                width: 120,
                height: 160,
                baseline: 140,
              },
            ]
          : [];
      const allSamples = [...glyphs, ...glyphList];
      const fullyCalibrated = complete && CALIBRATION_CHARS.every(ch => [1,2].every(n => allSamples.some(g => g.ch===ch && g.sampleNo===n)));
      if (glyphList.length || fullyCalibrated) {
        await onSaveGlyphs(glyphList, fullyCalibrated);
      }
      setStrokes([]);
      if (complete) {
        setSavedNotice(fullyCalibrated ? 'Calibration completed.' : 'Partial samples saved; learned characters are available now.');
      } else {
        setSavedNotice(`Saved sample #${sampleNo} for "${selectedChar}".`);
        setSampleNo(sampleNo === 1 ? 2 : 1);
      }
      setTimeout(() => setSavedNotice(null), 2400);
    } catch {
      setSavedNotice('Could not save calibration. Please try again.');
      setTimeout(() => setSavedNotice(null), 3200);
    } finally {
      setSaving(false);
    }
  };

  const hasGlyph = (ch: string, sNo: 1 | 2) =>
    glyphs.some((g) => g.ch === ch && g.sampleNo === sNo);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-black/[0.07] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#111111]">
              Studio Settings
            </h2>
            <p className="text-xs text-zinc-500">
              User preferences, handwriting calibration, and API connection mode
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-zinc-400 transition hover:bg-zinc-100 hover:text-[#111111]"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 border-b border-black/[0.06] px-6 py-2.5">
          {[
            { id: 'preferences' as const, label: 'Preferences', icon: SlidersHorizontal },
            { id: 'calibration' as const, label: 'Handwriting', icon: PenTool },
            { id: 'studio' as const, label: 'PDF & API', icon: Database },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'text-zinc-500 hover:bg-[#F5F3FF] hover:text-[#111111]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.7} />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {savedNotice && (
            <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#A78BFA]/40 bg-[#F5F3FF] px-3.5 py-2 text-xs font-medium text-[#6D28D9]">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
              {savedNotice}
            </div>
          )}

          {tab === 'preferences' && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-600">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="mt-2 w-full rounded-2xl border border-black/10 bg-[#F7F8FA] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#8B5CF6] focus:bg-white focus:outline-none"
                  >
                    <option value="en">English (en)</option>
                    <option value="tr">Turkish (tr)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-600">Level</label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="mt-2 w-full rounded-2xl border border-black/10 bg-[#F7F8FA] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#8B5CF6] focus:bg-white focus:outline-none"
                  >
                    <option value="baslangic">Beginner</option>
                    <option value="orta">Intermediate</option>
                    <option value="ileri">Advanced</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600">
                  Agent Feedback Style
                </label>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      id: 'puf_nokta',
                      title: 'Key Hint',
                      desc: 'Short, guiding nudges',
                    },
                    {
                      id: 'detayli',
                      title: 'Detailed',
                      desc: 'Full concept explanations',
                    },
                    {
                      id: 'kisa',
                      title: 'Minimal',
                      desc: 'Critical line alerts only',
                    },
                  ].map((opt) => {
                    const active = feedbackStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFeedbackStyle(opt.id)}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? 'border-[#8B5CF6] bg-[#F5F3FF]'
                            : 'border-black/[0.07] bg-[#FAFAFB] hover:border-black/20'
                        }`}
                      >
                        <div className="text-sm font-semibold text-[#111111]">{opt.title}</div>
                        <div className="mt-1 text-[11px] text-zinc-500">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleSavePrefs}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Save className="h-4 w-4 text-[#C4B5FD]" strokeWidth={1.7} />
                  {saving ? 'Saving...' : 'Save Preferences'}
                </button>
              </div>
            </div>
          )}

          {tab === 'calibration' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#A78BFA]/30 bg-[#F5F3FF]/60 p-4">
                <p className="text-xs leading-relaxed text-zinc-600">
                  Draw 2 samples per character (<span className="font-mono font-semibold text-[#111111]">ı</span> and{' '}
                  <span className="font-mono font-semibold text-[#111111]">i</span> are stored separately). Until calibration
                  is complete, unlearned characters render in{' '}
                  <span className="font-['Caveat'] text-base text-[#6D28D9]">Caveat</span> handwriting font.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CALIBRATION_CHARS.map((ch) => {
                  const s1 = hasGlyph(ch, 1);
                  const s2 = hasGlyph(ch, 2);
                  const active = selectedChar === ch;
                  return (
                    <button
                      key={ch}
                      onClick={() => {
                        setSelectedChar(ch);
                        setStrokes([]);
                      }}
                      className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm transition ${
                        active
                          ? 'border-[#8B5CF6] bg-[#111111] text-white'
                          : 'border-black/10 bg-[#FAFAFB] text-[#111111] hover:border-[#A78BFA]'
                      }`}
                    >
                      <span>{ch}</span>
                      <span className="flex gap-0.5">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            s1 ? 'bg-emerald-500' : active ? 'bg-white/30' : 'bg-zinc-300'
                          }`}
                        />
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            s2 ? 'bg-emerald-500' : active ? 'bg-white/30' : 'bg-zinc-300'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-500">Sample:</span>
                  {([1, 2] as const).map((n) => (
                    <button
                      key={n}
                      onClick={() => {
                        setSampleNo(n);
                        setStrokes([]);
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        sampleNo === n
                          ? 'bg-[#111111] text-white'
                          : 'border border-black/10 bg-white text-zinc-600 hover:text-[#111111]'
                      }`}
                    >
                      #{n}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setStrokes([])}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-[#111111]"
                >
                  <Eraser className="h-3.5 w-3.5" strokeWidth={1.7} />
                  Clear
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#FAFAFB]">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={190}
                  onPointerDown={handlePadDown}
                  onPointerMove={handlePadMove}
                  onPointerUp={handlePadUp}
                  onPointerCancel={handlePadUp}
                  className="h-[190px] w-full cursor-crosshair touch-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs text-zinc-500">
                  Saved samples:{' '}
                  <span className="font-mono font-medium text-[#111111]">{glyphs.length}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSaveGlyphSample(false)}
                    disabled={saving || strokes.length === 0}
                    className="rounded-full border border-black/12 bg-white px-4 py-2 text-xs font-medium text-[#111111] transition hover:bg-zinc-50 disabled:opacity-40"
                  >
                    Save Sample
                  </button>
                  <button
                    onClick={() => handleSaveGlyphSample(true)}
                    disabled={saving}
                    className="rounded-full bg-[#111111] px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
                  >
                    Finish Calibration
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'studio' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#7C3AED]">
                      <Radio className="h-4 w-4" strokeWidth={1.8} />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#111111]">API Connection Mode</div>
                      <div className="text-xs text-zinc-500">
                        WebSocket status:{' '}
                        <span className="font-mono font-medium text-[#111111]">{wsStatus}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex rounded-full border border-black/10 bg-white p-0.5">
                    {(['live', 'mock'] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => void onSwitchMode(m)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                          connectionMode === m
                            ? 'bg-[#111111] text-white'
                            : 'text-zinc-500 hover:text-[#111111]'
                        }`}
                      >
                        {m === 'live' ? 'Live API' : 'Demo Mock'}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mt-3 font-mono text-[11px] text-zinc-500">
                  REST: /api · STOMP WS: /ws · Page Geometry: 1000×1414 (36 lines)
                </p>
              </div>

              <div className="space-y-3 rounded-2xl border border-black/[0.06] bg-[#FAFAFB] p-4">
                <div className="text-sm font-semibold text-[#111111]">
                  Default Paper & PDF Display
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-zinc-500">New Page Background</label>
                    <select
                      value={paperSettings.defaultBackground}
                      onChange={(e) =>
                        onUpdatePaperSettings({
                          ...paperSettings,
                          defaultBackground: e.target.value as PaperDisplaySettings['defaultBackground'],
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#111111]"
                    >
                      <option value="LINED">Lined (LINED)</option>
                      <option value="GRID">Grid (GRID)</option>
                      <option value="PLAIN">Plain (PLAIN)</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-[#111111]">
                      <span>Line Numbers (1–36)</span>
                      <input
                        type="checkbox"
                        checked={paperSettings.showLineNumbers}
                        onChange={(e) =>
                          onUpdatePaperSettings({
                            ...paperSettings,
                            showLineNumbers: e.target.checked,
                          })
                        }
                        className="accent-[#7C5CFF]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
