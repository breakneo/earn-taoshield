import { DEMO_PRESETS, type DemoPreset, type ImageInput } from '@taoshield/core';
import { ImagePlus, Loader2, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import { COPY, type Lang } from '../i18n';

interface InputWorkbenchProps {
  lang: Lang;
  text: string;
  image?: ImageInput;
  loading: boolean;
  activePresetId?: string | null;
  error?: string | null;
  onTextChange: (val: string) => void;
  onImageChange: (img?: ImageInput) => void;
  onVerify: () => void;
  onSelectPreset: (preset: DemoPreset) => void;
}

export function InputWorkbench({
  lang,
  text,
  image,
  loading,
  activePresetId,
  error,
  onTextChange,
  onImageChange,
  onVerify,
  onSelectPreset,
}: InputWorkbenchProps) {
  const t = COPY[lang];
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const loadFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImageChange({
          dataUrl: reader.result,
          fileName: file.name,
          mimeType: file.type,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) loadFile(f);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) loadFile(f);
  };

  return (
    <section className="mx-auto max-w-4xl">
      {/* Compact Hero */}
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-4xl">
          {t.heroTitle}
        </h1>
        <p className="mx-auto mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-400">
          {t.heroSubtitle}
        </p>
      </div>

      {/* Input Card */}
      <div className="glass-panel rounded-2xl p-4 shadow-2xl sm:p-5">
        <textarea
          rows={4}
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder={t.inputPlaceholder}
          className="w-full resize-none rounded-xl border border-slate-800 bg-slate-950/85 p-3.5 font-mono text-sm leading-relaxed text-slate-100 placeholder:font-sans placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
        />

        {/* Image dropzone + Verify action */}
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={`flex flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed px-3.5 py-2.5 transition ${
              dragging
                ? 'border-emerald-400 bg-emerald-500/10'
                : image
                  ? 'border-emerald-500/40 bg-emerald-500/5'
                  : 'border-slate-700/80 bg-slate-900/50 hover:border-slate-500'
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            {image?.dataUrl ? (
              <>
                <img
                  src={image.dataUrl}
                  alt={image.fileName ?? 'Uploaded screenshot'}
                  className="h-9 w-12 rounded border border-slate-700 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-xs font-medium text-emerald-300">
                    {image.fileName ?? 'attached-image.png'}
                  </div>
                  <div className="text-[11px] text-slate-400">{t.imageReadyHint}</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onImageChange(undefined);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-rose-400"
                  title={t.removeImage}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <ImagePlus className="h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-200">{t.attachImage}</div>
                  <div className="truncate text-[11px] text-slate-500">{t.dropHint}</div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onVerify}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.verifyingBtn}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{t.verifyBtn}</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* 4 Live One-Click Demo Cases — never disabled during loading so users can interrupt & switch immediately */}
      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1 px-1">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {t.livePresetsLabel}
          </span>
          <span className="font-mono text-[11px] text-slate-500">{t.presetsHint}</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {DEMO_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            const dotColor =
              preset.expectedVerdict === 'HIGH_RISK_SCAM'
                ? 'bg-rose-400'
                : preset.expectedVerdict === 'VERIFIED_SAFE'
                  ? 'bg-emerald-400'
                  : 'bg-amber-400';
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`group rounded-xl border p-3 text-left transition ${
                  isActive
                    ? 'border-emerald-500/60 bg-slate-900/95 shadow-[0_0_16px_rgba(16,185,129,0.14)]'
                    : 'border-slate-800/90 bg-slate-900/60 hover:border-emerald-500/40 hover:bg-slate-900/95'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-mono text-[10px] font-medium text-slate-400">
                    <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                    {preset.badge}
                  </span>
                  <span className="font-mono text-[10px] text-emerald-400 opacity-0 transition group-hover:opacity-100">
                    {t.runChip}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-slate-100">
                  {lang === 'zh' ? preset.titleZh : preset.title}
                </div>
                <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
                  {lang === 'zh' ? preset.subtitleZh : preset.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
