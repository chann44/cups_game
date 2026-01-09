/**
 * API Error Handlers
 * Standardized error responses
 */

import { NextResponse } from "next/server";
import { HTTP_STATUS, API_ERRORS } from "@/src/config/constants";
import { ApiResponse } from "./types";

export class ApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number = HTTP_STATUS.BAD_REQUEST) {
    super(message);
    this.statusCode = statusCode;
    this.name = "ApiError";
  }
}

export function errorResponse(
  error: string | Error,
  statusCode: number = HTTP_STATUS.INTERNAL_ERROR
): NextResponse<ApiResponse> {
  const message = error instanceof Error ? error.message : error;
  const code =
    error instanceof ApiError ? error.statusCode : statusCode;

  console.error(`[API Error ${code}]:`, message);

  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    { status: code }
  );
}

export function successResponse<T>(
  data: T,
  message?: string
): NextResponse<ApiResponse<T>> {
  return NextResponse.json({
    success: true,
    data,
    ...(message && { message }),
  });
}

// Specific error creators
export const errors = {
  unauthorized: (message: string = API_ERRORS.UNAUTHORIZED) =>
    new ApiError(message, HTTP_STATUS.UNAUTHORIZED),

  badRequest: (message: string = API_ERRORS.INVALID_REQUEST) =>
    new ApiError(message, HTTP_STATUS.BAD_REQUEST),

  notFound: (message: string = API_ERRORS.GAME_NOT_FOUND) =>
    new ApiError(message, HTTP_STATUS.NOT_FOUND),

  forbidden: (message: string = "Forbidden") =>
    new ApiError(message, HTTP_STATUS.FORBIDDEN),

  internal: (message: string = API_ERRORS.INTERNAL_ERROR) =>
    new ApiError(message, HTTP_STATUS.INTERNAL_ERROR),
};

/**
 * Catch-all error handler for API routes
 */
export function handleApiError(error: unknown): NextResponse<ApiResponse> {
  if (error instanceof ApiError) {
    return errorResponse(error, error.statusCode);
  }

  if (error instanceof Error) {
    return errorResponse(error.message, HTTP_STATUS.INTERNAL_ERROR);
  }

  return errorResponse(
    API_ERRORS.INTERNAL_ERROR,
    HTTP_STATUS.INTERNAL_ERROR
  );
}
