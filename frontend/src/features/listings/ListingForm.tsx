import { Loader2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { z } from 'zod';
import { parseApiError } from '../../shared/utils/apiError';
import { ImageUploader } from './ImageUploader';
import {
    CATEGORY_LABELS,
    CONDITION_LABELS,
    LISTING_CATEGORIES,
    LISTING_CONDITIONS,
    type CreateListingPayload,
    type ListingCategory,
    type ListingCondition,
} from './listingTypes';
import {
    centsToDollarsInput,
    dollarsToCents,
    MAX_LISTING_IMAGES,
} from './listingUtils';
import {
    AiListingDraftPanel,
    type ListingDraftFormValues,
} from '../ai/AiListingDraftPanel';

const listingFormSchema = z.object({
    title: z
        .string()
        .trim()
        .min(3, 'Title must be at least 3 characters')
        .max(140, 'Title must be at most 140 characters'),
    description: z
        .string()
        .trim()
        .min(10, 'Description must be at least 10 characters')
        .max(4000, 'Description must be at most 4000 characters'),
    priceDollars: z
        .string()
        .trim()
        .min(1, 'Price is required')
        .refine((val) => {
            const cents = dollarsToCents(val);
            return cents !== null && cents > 0;
        }, 'Enter a valid positive price (up to 2 decimal places)'),
    category: z.enum([
        'ELECTRONICS',
        'FASHION',
        'HOME_LIVING',
        'BEAUTY',
        'SPORTS',
        'VEHICLES',
        'OTHER',
    ]),
    condition: z.enum(['NEW', 'LIKE_NEW', 'GREAT', 'GOOD', 'FAIR']),
    images: z
        .array(z.string().url('Each image must be a valid URL'))
        .min(1, 'Please upload at least 1 photo')
        .max(
            MAX_LISTING_IMAGES,
            `At most ${MAX_LISTING_IMAGES} photos are allowed`,
        ),
});

type ListingFormField =
    | 'title'
    | 'description'
    | 'priceDollars'
    | 'category'
    | 'condition'
    | 'images';

export interface ListingFormInitialValues {
    title: string;
    description: string;
    priceCents: number;
    category: ListingCategory;
    condition: ListingCondition;
    images: string[];
}

interface ListingFormProps {
    mode: 'create' | 'edit';
    initialValues?: ListingFormInitialValues;
    isSubmitting: boolean;
    onSubmitPayload: (payload: CreateListingPayload) => Promise<void>;
    onCancel?: () => void;
    /** Future-ready header action slot (e.g. Phase 2 AI Auto-Fill button) */
    headerActionSlot?: ReactNode;
}

export function ListingForm({
    mode,
    initialValues,
    isSubmitting,
    onSubmitPayload,
    onCancel,
    headerActionSlot,
}: ListingFormProps) {
    const [title, setTitle] = useState(initialValues?.title ?? '');
    const [category, setCategory] = useState<ListingCategory>(
        initialValues?.category ?? 'ELECTRONICS',
    );
    const [condition, setCondition] = useState<ListingCondition>(
        initialValues?.condition ?? 'LIKE_NEW',
    );
    const [priceDollars, setPriceDollars] = useState(
        initialValues ? centsToDollarsInput(initialValues.priceCents) : '',
    );
    const [description, setDescription] = useState(
        initialValues?.description ?? '',
    );
    const [images, setImages] = useState<string[]>(initialValues?.images ?? []);

    const [fieldErrors, setFieldErrors] = useState<
        Partial<Record<ListingFormField, string>>
    >({});
    const [formError, setFormError] = useState<string | null>(null);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setFormError(null);
        setFieldErrors({});

        const parsed = listingFormSchema.safeParse({
            title,
            description,
            priceDollars,
            category,
            condition,
            images,
        });

        if (!parsed.success) {
            const nextErrors: Partial<Record<ListingFormField, string>> = {};
            for (const issue of parsed.error.issues) {
                const key = String(issue.path[0] ?? '') as ListingFormField;
                if (!nextErrors[key]) {
                    nextErrors[key] = issue.message;
                }
            }
            setFieldErrors(nextErrors);
            return;
        }

        const priceCents = dollarsToCents(parsed.data.priceDollars);
        if (priceCents === null || priceCents <= 0) {
            setFieldErrors({ priceDollars: 'Enter a valid positive price' });
            return;
        }

        try {
            await onSubmitPayload({
                title: parsed.data.title,
                description: parsed.data.description,
                priceCents,
                category: parsed.data.category,
                condition: parsed.data.condition,
                images: parsed.data.images,
            });
        } catch (err: unknown) {
            const apiErr = parseApiError(
                err,
                mode === 'create'
                    ? 'Could not publish your listing.'
                    : 'Could not save listing changes.',
            );

            const mappedErrors: Partial<Record<ListingFormField, string>> = {};
            for (const [key, msg] of Object.entries(apiErr.fieldErrors)) {
                if (key === 'priceCents') {
                    mappedErrors.priceDollars = msg;
                } else if (
                    key === 'title' ||
                    key === 'description' ||
                    key === 'category' ||
                    key === 'condition' ||
                    key === 'images'
                ) {
                    mappedErrors[key] = msg;
                }
            }

            if (Object.keys(mappedErrors).length > 0) {
                setFieldErrors(mappedErrors);
            } else {
                setFormError(apiErr.message);
            }
        }
    };

    return (
        <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 shadow-2xl sm:p-8">
            {/* Header with Future-Ready Slot for Phase 2 AI Auto-Fill */}
            <div className="flex flex-col gap-4 border-b border-[#22242a] pb-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#f5f3ef]">
                        {mode === 'create'
                            ? 'List an item for sale'
                            : 'Edit listing'}
                    </h1>
                    <p className="mt-1 text-sm text-[#b6b3ac]">
                        {mode === 'create'
                            ? 'Add clear photos and honest details so buyers can trust your listing.'
                            : 'Update your item details. Reserved or sold items cannot be modified.'}
                    </p>
                </div>

                {/* Dedicated slot container for upcoming Phase 2 AI Auto-Fill action */}
                <div
                    data-slot="listing-header-actions"
                    className="flex shrink-0 items-center gap-2"
                >
                    {headerActionSlot}
                </div>
                {mode === 'create' && (
                    <div className="mt-4">
                        <AiListingDraftPanel
                            coverImageUrl={images[0]}
                            currentValues={{
                                title,
                                description,
                                category,
                                condition,
                                price: priceDollars,
                            }}
                            onApplyDraft={(next: ListingDraftFormValues) => {
                                setTitle(next.title);
                                setDescription(next.description);
                                setCategory(next.category);
                                setCondition(next.condition);
                                setPriceDollars(next.price);
                            }}
                        />
                    </div>
                )}
            </div>

            {formError && (
                <div
                    role="alert"
                    className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
                >
                    {formError}
                </div>
            )}

            <form
                onSubmit={(e) => void handleSubmit(e)}
                noValidate
                className="mt-6 space-y-6"
            >
                {/* Photos Uploader */}
                <ImageUploader
                    images={images}
                    onChange={setImages}
                    disabled={isSubmitting}
                    error={fieldErrors.images}
                />

                {/* Title */}
                <div>
                    <label
                        htmlFor="listing-title"
                        className="block text-xs font-medium text-[#d2cfc8]"
                    >
                        Title
                    </label>
                    <input
                        id="listing-title"
                        type="text"
                        maxLength={140}
                        placeholder="e.g. Graphite Pro Smartphone 256GB"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        disabled={isSubmitting}
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
                    />
                    {fieldErrors.title && (
                        <p className="mt-1 text-xs text-rose-400">
                            {fieldErrors.title}
                        </p>
                    )}
                </div>

                {/* Category / Condition / Price Row */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                        <label
                            htmlFor="listing-category"
                            className="block text-xs font-medium text-[#d2cfc8]"
                        >
                            Category
                        </label>
                        <select
                            id="listing-category"
                            value={category}
                            onChange={(e) =>
                                setCategory(e.target.value as ListingCategory)
                            }
                            disabled={isSubmitting}
                            className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
                        >
                            {LISTING_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                    {CATEGORY_LABELS[cat]}
                                </option>
                            ))}
                        </select>
                        {fieldErrors.category && (
                            <p className="mt-1 text-xs text-rose-400">
                                {fieldErrors.category}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="listing-condition"
                            className="block text-xs font-medium text-[#d2cfc8]"
                        >
                            Condition
                        </label>
                        <select
                            id="listing-condition"
                            value={condition}
                            onChange={(e) =>
                                setCondition(e.target.value as ListingCondition)
                            }
                            disabled={isSubmitting}
                            className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
                        >
                            {LISTING_CONDITIONS.map((cond) => (
                                <option key={cond} value={cond}>
                                    {CONDITION_LABELS[cond]}
                                </option>
                            ))}
                        </select>
                        {fieldErrors.condition && (
                            <p className="mt-1 text-xs text-rose-400">
                                {fieldErrors.condition}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="listing-price"
                            className="block text-xs font-medium text-[#d2cfc8]"
                        >
                            Price (USD)
                        </label>
                        <div className="relative mt-1.5">
                            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-[#9c9992]">
                                $
                            </span>
                            <input
                                id="listing-price"
                                type="text"
                                inputMode="decimal"
                                placeholder="199.00"
                                value={priceDollars}
                                onChange={(e) =>
                                    setPriceDollars(e.target.value)
                                }
                                disabled={isSubmitting}
                                className="h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] pr-3.5 pl-8 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
                            />
                        </div>
                        {fieldErrors.priceDollars && (
                            <p className="mt-1 text-xs text-rose-400">
                                {fieldErrors.priceDollars}
                            </p>
                        )}
                    </div>
                </div>

                {/* Description */}
                <div>
                    <div className="flex items-center justify-between">
                        <label
                            htmlFor="listing-description"
                            className="block text-xs font-medium text-[#d2cfc8]"
                        >
                            Description
                        </label>
                        <span className="text-xs text-[#8b8882]">
                            {description.length}/4000
                        </span>
                    </div>
                    <textarea
                        id="listing-description"
                        rows={5}
                        maxLength={4000}
                        placeholder="Describe condition, included accessories, dimensions, or any wear..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        disabled={isSubmitting}
                        className="mt-1.5 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] p-3.5 text-sm leading-relaxed text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
                    />
                    {fieldErrors.description && (
                        <p className="mt-1 text-xs text-rose-400">
                            {fieldErrors.description}
                        </p>
                    )}
                </div>

                {/* Actions */}
                <div className="flex flex-col-reverse gap-3 border-t border-[#22242a] pt-6 sm:flex-row sm:justify-end">
                    {onCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={isSubmitting}
                            className="h-11 rounded-xl border border-[#363941] bg-[#1c1e22] px-5 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 disabled:opacity-50"
                        >
                            Cancel
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-6 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:opacity-60"
                    >
                        {isSubmitting && (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        <span>
                            {isSubmitting
                                ? mode === 'create'
                                    ? 'Publishing...'
                                    : 'Saving changes...'
                                : mode === 'create'
                                  ? 'Publish listing'
                                  : 'Save changes'}
                        </span>
                    </button>
                </div>
            </form>
        </div>
    );
}
