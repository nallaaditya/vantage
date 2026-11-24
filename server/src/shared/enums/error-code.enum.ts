/**
 * Every error the API can return. The browser maps `messageKey` (errors.<CODE>) to the user's language.
 * Keep in sync with client/src/i18n locale files.
 */
export enum ErrorCode {
    INTERNAL_ERROR = 'INTERNAL_ERROR',
    VALIDATION_FAILED = 'VALIDATION_FAILED',
    NOT_FOUND = 'NOT_FOUND',
    RATE_LIMITED = 'RATE_LIMITED',
    BAD_REQUEST = 'BAD_REQUEST',
    FORBIDDEN = 'FORBIDDEN',
    NO_DATA = 'NO_DATA',
}
