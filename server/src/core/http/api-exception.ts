import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../../shared/enums/error-code.enum';

/** Throw this from services for any expected failure. */
export class ApiException extends HttpException {
    constructor(
        readonly code: ErrorCode,
        status: HttpStatus = HttpStatus.BAD_REQUEST,
        readonly details?: unknown,
    ) {
        super({ code }, status);
    }
}

export interface ApiErrorBody {
    error: {
        code: ErrorCode;
        messageKey: string;
        status: number;
        requestId: string;
        details?: unknown;
    };
}
