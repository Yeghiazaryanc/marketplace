import { Loader2, Star, X } from 'lucide-react';
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useState,
} from 'react';
import { useAppDispatch } from '../../app/hooks';
import { pushToast } from '../../shared/toast/toastSlice';
import { parseApiError } from '../../shared/utils/apiError';
import { useCreateReviewMutation } from './reviewsApi';
import {
  RATING_DESCRIPTIONS,
  REVIEW_COMMENT_MAX_LENGTH,
  reviewFormSchema,
} from './reviewUtils';

interface ReviewModalProps {
  isOpen: boolean;
  orderId: string;
  listingTitle: string;
  sellerName: string;
  sellerUsername?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

export function ReviewModal({
  isOpen,
  orderId,
  listingTitle,
  sellerName,
  sellerUsername,
  onClose,
  onSuccess,
}: ReviewModalProps) {
  const dispatch = useAppDispatch();
  const [createReview, { isLoading }] = useCreateReviewMutation();

  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRating(0);
    setHoveredRating(0);
    setComment('');
    setRatingError(null);
    setCommentError(null);
    setSubmitError(null);
  }, [isOpen, orderId]);

  if (!isOpen) return null;

  const displayedRating = hoveredRating || rating;
  const trimmedLength = comment.trim().length;

  const handleStarKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    starValue: number
  ) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      setRating(Math.min(5, starValue + 1));
      setRatingError(null);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      setRating(Math.max(1, starValue - 1));
      setRatingError(null);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setRating(1);
      setRatingError(null);
    } else if (event.key === 'End') {
      event.preventDefault();
      setRating(5);
      setRatingError(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;

    setRatingError(null);
    setCommentError(null);
    setSubmitError(null);

    const parsed = reviewFormSchema.safeParse({ rating, comment });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'rating') {
          setRatingError(issue.message);
        } else if (issue.path[0] === 'comment') {
          setCommentError(issue.message);
        }
      }
      return;
    }

    try {
      await createReview({
        orderId,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        sellerUsername,
      }).unwrap();

      dispatch(
        pushToast({
          variant: 'success',
          title: 'Review submitted',
          description: `Thanks for rating ${sellerName}!`,
        })
      );
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Could not submit your review.');
      setSubmitError(apiErr.message);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={() => {
          if (!isLoading) onClose();
        }}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-[#2c2f36] bg-[#151619] p-6 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[#22242a] pb-4">
          <div className="min-w-0">
            <h2
              id="review-modal-title"
              className="text-lg font-bold text-[#f5f3ef]"
            >
              Leave a review
            </h2>
            <p className="mt-1 truncate text-xs text-[#b6b3ac]">
              Rate your experience with{' '}
              <span className="font-medium text-[#f5f3ef]">{sellerName}</span>{' '}
              for “{listingTitle}”
            </p>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={onClose}
            aria-label="Close review modal"
            className="rounded-lg p-1.5 text-[#8b8882] transition hover:bg-white/5 hover:text-[#f5f3ef] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
          >
            {submitError}
          </div>
        )}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="mt-5 space-y-5"
        >
          {/* Star Rating Picker */}
          <div>
            <span className="block text-xs font-medium text-[#d2cfc8]">
              Overall rating <span className="text-rose-400">*</span>
            </span>

            <div className="mt-2.5 flex items-center gap-3">
              <div
                role="radiogroup"
                aria-label="Star rating"
                onMouseLeave={() => setHoveredRating(0)}
                className="flex items-center gap-1.5"
              >
                {STAR_VALUES.map((star) => {
                  const isFilled = star <= displayedRating;
                  const isChecked = star === rating;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={isChecked}
                      aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
                      disabled={isLoading}
                      onMouseEnter={() => setHoveredRating(star)}
                      onFocus={() => setHoveredRating(star)}
                      onBlur={() => setHoveredRating(0)}
                      onClick={() => {
                        setRating(star);
                        setRatingError(null);
                      }}
                      onKeyDown={(e) => handleStarKeyDown(e, star)}
                      className="rounded-lg p-1 transition hover:scale-110 focus:ring-2 focus:ring-[#d6b685] focus:outline-none disabled:opacity-50"
                    >
                      <Star
                        className={`h-7 w-7 transition ${
                          isFilled
                            ? 'fill-[#d6b685] text-[#d6b685]'
                            : 'text-[#3a3d46]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {displayedRating > 0 && (
                <span className="text-xs font-semibold text-[#d6b685]">
                  {displayedRating}/5 · {RATING_DESCRIPTIONS[displayedRating]}
                </span>
              )}
            </div>

            {ratingError && (
              <p role="alert" className="mt-1.5 text-xs text-rose-400">
                {ratingError}
              </p>
            )}
          </div>

          {/* Comment Textarea */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="review-comment"
                className="block text-xs font-medium text-[#d2cfc8]"
              >
                Comment (optional)
              </label>
              <span
                className={`text-xs ${
                  trimmedLength > REVIEW_COMMENT_MAX_LENGTH
                    ? 'font-semibold text-rose-400'
                    : 'text-[#8b8882]'
                }`}
              >
                {trimmedLength}/{REVIEW_COMMENT_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="review-comment"
              rows={4}
              placeholder="Share details about item condition, packaging, or communication..."
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (commentError) setCommentError(null);
              }}
              disabled={isLoading}
              className="mt-1.5 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] p-3.5 text-sm leading-relaxed text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
            />
            {commentError && (
              <p role="alert" className="mt-1 text-xs text-rose-400">
                {commentError}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#22242a] pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={isLoading}
              onClick={onClose}
              className="h-10 rounded-xl border border-[#363941] bg-[#1c1e22] px-4 text-sm font-medium text-[#f5f3ef] transition hover:border-[#4b4f5a] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:opacity-60"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isLoading ? 'Submitting...' : 'Submit Review'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}