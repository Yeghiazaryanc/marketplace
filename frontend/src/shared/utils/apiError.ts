import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

export interface BackendErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[] | undefined> | { fields?: string[] };
  };
}

export interface ParsedApiError {
  status: number | null;
  code: string;
  message: string;
  conflictFields: string[];
  fieldErrors: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isFetchBaseQueryError(error: unknown): error is FetchBaseQueryError {
  return isRecord(error) && 'status' in error;
}

export function parseApiError(
  error: unknown,
  fallbackMessage = 'Something went wrong. Please try again.'
): ParsedApiError {
  if (!isFetchBaseQueryError(error)) {
    return {
      status: null,
      code: 'UNKNOWN_ERROR',
      message: error instanceof Error ? error.message : fallbackMessage,
      conflictFields: [],
      fieldErrors: {},
    };
  }

  const numericStatus = typeof error.status === 'number' ? error.status : null;
  const data = error.data;

  if (isRecord(data) && isRecord(data.error)) {
    const errObj = data.error;
    const code = typeof errObj.code === 'string' ? errObj.code : 'API_ERROR';
    const message = typeof errObj.message === 'string' ? errObj.message : fallbackMessage;

    const conflictFields: string[] = [];
    const fieldErrors: Record<string, string> = {};

    if (isRecord(errObj.details)) {
      if (Array.isArray(errObj.details.fields)) {
        for (const f of errObj.details.fields) {
          if (typeof f === 'string') conflictFields.push(f);
        }
      } else {
        for (const [key, val] of Object.entries(errObj.details)) {
          if (Array.isArray(val) && typeof val[0] === 'string') {
            fieldErrors[key] = val[0];
          }
        }
      }
    }

    return {
      status: numericStatus,
      code,
      message,
      conflictFields,
      fieldErrors,
    };
  }

  return {
    status: numericStatus,
    code: typeof error.status === 'string' ? error.status : 'NETWORK_ERROR',
    message:
      error.status === 'FETCH_ERROR'
        ? 'Unable to reach Swaply server. Please check your connection.'
        : fallbackMessage,
    conflictFields: [],
    fieldErrors: {},
  };
}