import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch } from '../../app/hooks';
import type {
  ListingCategory,
  ListingCondition,
} from '../listings/listingTypes';
import { SafeImage } from '../../shared/components/SafeImage';
import { pushToast } from '../../shared/toast/toastSlice';
import { parseApiError } from '../../shared/utils/apiError';
import { formatPriceCents } from '../../shared/utils/formatPriceCents';
import { useGenerateListingDraftMutation } from './aiApi';
import {
  AI_DRAFT_NOTES_MAX_LENGTH,
  centsToDollarInputString,
  isValidCloudinaryImageUrl,
} from './aiUtils';

export interface ListingDraftFormValues {
  title: string;
  description: string;
  category: ListingCategory;
  condition: ListingCondition;
  price: string;
}

interface AiListingDraftPanelProps {
  coverImageUrl?: string;
  currentValues: ListingDraftFormValues;
  onApplyDraft: (values: ListingDraftFormValues) => void;
}

interface AppliedAiResult {
  reasoning: string;
  suggestedPriceCents: number;
  previousSnapshot: ListingDraftFormValues;
}

export function AiListingDraftPanel({
  coverImageUrl,
  currentValues,
  onApplyDraft,
}: AiListingDraftPanelProps) {
  const dispatch = useAppDispatch();
  const [generateDraft, { isLoading }] = useGenerateListingDraftMutation();

  const [isExpanded, setIsExpanded] = useState(false);
  const [notes, setNotes] = useState('');
  const [inlineHint, setInlineHint] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [appliedResult, setAppliedResult] = useState<AppliedAiResult | null>(
    null
  );

  const hasValidCoverImage = isValidCloudinaryImageUrl(coverImageUrl);
  const trimmedNotes = notes.trim();
  const canGenerate = hasValidCoverImage || trimmedNotes.length > 0;

  const handleGenerate = async () => {
    if (isLoading) return;

    setInlineHint(null);
    setErrorBanner(null);

    if (!canGenerate) {
      setInlineHint('Upload a photo or add brief notes first.');
      return;
    }

    if (trimmedNotes.length > AI_DRAFT_NOTES_MAX_LENGTH) {
      setInlineHint(
        `Notes must be at most ${AI_DRAFT_NOTES_MAX_LENGTH} characters.`
      );
      return;
    }

    const previousSnapshot: ListingDraftFormValues = { ...currentValues };

    try {
      const res = await generateDraft({
        ...(hasValidCoverImage && coverImageUrl
          ? { imageUrl: coverImageUrl }
          : {}),
        ...(trimmedNotes.length > 0 ? { notes: trimmedNotes } : {}),
      }).unwrap();

      const { draft } = res.data;

      onApplyDraft({
        title: draft.title,
        description: draft.description,
        category: draft.category,
        condition: draft.condition,
        price: centsToDollarInputString(draft.suggestedPriceCents),
      });

      setAppliedResult({
        reasoning: draft.reasoning,
        suggestedPriceCents: draft.suggestedPriceCents,
        previousSnapshot,
      });

      dispatch(
        pushToast({
          variant: 'success',
          title: 'AI draft applied',
          description: 'Review the suggested fields or click Undo anytime.',
        })
      );
    } catch (err: unknown) {
      const apiErr = parseApiError(
        err,
        'AI assistant is temporarily unavailable — you can still fill in the form manually.'
      );

      const friendlyMessage =
        apiErr.status === 429
          ? 'Too many AI draft requests right now. Please wait a few minutes or fill in the form manually.'
          : apiErr.status === 503
            ? 'AI assistant is temporarily unavailable — you can still fill in the form manually.'
            : apiErr.message;

      setErrorBanner(friendlyMessage);
      dispatch(
        pushToast({
          variant: 'info',
          title: 'AI Auto-Fill unavailable',
          description: friendlyMessage,
        })
      );
    }
  };

  const handleUndo = () => {
    if (!appliedResult) return;
    onApplyDraft(appliedResult.previousSnapshot);
    setAppliedResult(null);
    dispatch(
      pushToast({
        variant: 'info',
        title: 'Previous form values restored',
      })
    );
  };

  return (
    <div className="space-y-3">
      {/* Header Slot Trigger Button */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setIsExpanded((prev) => !prev);
            setInlineHint(null);
          }}
          aria-expanded={isExpanded}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#d6b685]/50 bg-[#24201a] px-4 text-xs font-semibold text-[#d6b685] transition hover:border-[#d6b685] hover:bg-[#2d271f]"
        >
          <Sparkles className="h-4 w-4" />
          <span>✨ AI Auto-Fill</span>
        </button>
      </div>

      {/* Expandable Inline AI Assistant Panel */}
      {isExpanded && (
        <div className="rounded-2xl border border-[#d6b685]/35 bg-[#181a1f] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#f5f3ef]">
                AI Smart Listing Generator
              </h2>
              <p className="mt-0.5 text-xs text-[#b6b3ac]">
                Generate title, description, category, condition, and a
                suggested price from your uploaded cover photo or brief notes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              aria-label="Collapse AI Auto-Fill panel"
              className="rounded-lg p-1 text-[#8b8882] transition hover:bg-white/5 hover:text-[#f5f3ef]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Cover Photo Status */}
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#26282e] bg-[#151619] p-3">
            {hasValidCoverImage && coverImageUrl ? (
              <>
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#2c2f36] bg-[#f4efe6]">
                  <SafeImage
                    src={coverImageUrl}
                    alt="Cover photo for AI analysis"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#f5f3ef]">
                    Cover photo ready for analysis
                  </p>
                  <p className="truncate text-[11px] text-[#9c9992]">
                    Verified Cloudinary upload will be analyzed automatically.
                  </p>
                </div>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              </>
            ) : (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1c1e22] text-[#8b8882]">
                  <ImageIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#d2cfc8]">
                    No cover photo uploaded yet
                  </p>
                  <p className="text-[11px] text-[#8b8882]">
                    Upload a photo below or enter brief item notes to generate a
                    draft.
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Notes Input */}
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ai-draft-notes"
                className="text-xs font-medium text-[#d2cfc8]"
              >
                Brief item notes (optional if photo uploaded)
              </label>
              <span
                className={`text-[11px] ${
                  trimmedNotes.length > AI_DRAFT_NOTES_MAX_LENGTH
                    ? 'font-semibold text-rose-400'
                    : 'text-[#8b8882]'
                }`}
              >
                {trimmedNotes.length}/{AI_DRAFT_NOTES_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="ai-draft-notes"
              rows={2}
              maxLength={AI_DRAFT_NOTES_MAX_LENGTH}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (inlineHint) setInlineHint(null);
              }}
              disabled={isLoading}
              placeholder="e.g. iPhone 15 Pro 256GB, minor scratch on frame, battery 94%, original box included"
              className="mt-1.5 w-full rounded-xl border border-[#2c2f36] bg-[#151619] px-3.5 py-2.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
            />
          </div>

          {inlineHint && (
            <p role="alert" className="mt-2 text-xs text-amber-300">
              {inlineHint}
            </p>
          )}

          {errorBanner && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>{errorBanner}</span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-[#8b8882]">
              {!canGenerate
                ? 'Upload a photo or add brief notes first.'
                : 'Your existing fields can be restored with 1-click Undo.'}
            </p>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleGenerate()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-4 text-xs font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing photo &amp; generating details...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Draft</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Reasoning Summary Banner + 1-Click Undo */}
      {appliedResult && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#d6b685]/40 bg-[#24201a] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#d6b685]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                AI suggestion applied · Suggested price{' '}
                {formatPriceCents(appliedResult.suggestedPriceCents)}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#e5e2dc]">
              {appliedResult.reasoning}
            </p>
          </div>

          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#d6b685]/50 bg-[#151619] px-3.5 text-xs font-semibold text-[#f5f3ef] transition hover:border-[#d6b685] hover:text-[#d6b685]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Undo AI fill</span>
          </button>
        </div>
      )}
    </div>
  );
}