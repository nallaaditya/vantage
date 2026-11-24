import {
    ArgumentsHost,
    Catch,
    ExceptionFilter,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodValidationException } from 'nestjs-zod';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { ApiErrorBody, ApiException } from './api-exception';

const STATUS_TO_CODE: Record<number, ErrorCode> = {
    [HttpStatus.BAD_REQUEST]: ErrorCode.BAD_REQUEST,
    [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
    [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
    [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.RATE_LIMITED,
    [HttpStatus.UNPROCESSABLE_ENTITY]: ErrorCode.VALIDATION_FAILED,
};

/** One error shape for every failure: { error: { code, messageKey, status, requestId, details } }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger(AllExceptionsFilter.name);

    catch(exception: unknown, host: ArgumentsHost): void {
        const http = host.switchToHttp();
        const request = http.getRequest<FastifyRequest>();
        const reply = http.getResponse<FastifyReply>();

        const status = exception instanceof HttpException ? exception.getStatus() : 500;
        const isValidation = exception instanceof ZodValidationException;
        const code =
            exception instanceof ApiException
                ? exception.code
                : isValidation
                  ? ErrorCode.VALIDATION_FAILED
                  : (STATUS_TO_CODE[status] ?? ErrorCode.INTERNAL_ERROR);
        const details = isValidation
            ? (exception.getZodError() as { issues: unknown[] }).issues
            : exception instanceof ApiException
              ? exception.details
              : undefined;

        if (status >= 500) {
            this.logger.error({ err: exception, requestId: request.id }, 'Unhandled error');
        }

        const body: ApiErrorBody = {
            error: {
                code,
                messageKey: `errors.${code}`,
                status,
                requestId: String(request.id),
                details,
            },
        };
        void reply.status(status).send(body);
    }
}
