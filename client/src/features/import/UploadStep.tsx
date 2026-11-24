import { FileSpreadsheet, UploadCloud } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { useInspect } from '@/shared/api/hooks';
import { ApiError } from '@/shared/api/client';
import type { Inspect } from '@/shared/api/types';
import { toast } from '@/shared/toast/toast';
import { isTooLarge, isXlsx, uploadFile } from './upload';

interface UploadStepProps {
    onReady: (upload: { id: string; fileName: string }, inspect: Inspect) => void;
}

/** Choose a file, send it to S3 in parts, then read its sheets and columns. */
export function UploadStep({ onReady }: UploadStepProps) {
    const { t } = useTranslation();
    const input = useRef<HTMLInputElement>(null);
    const inspect = useInspect();
    const [name, setName] = useState('');
    const [progress, setProgress] = useState<number | null>(null);
    const [over, setOver] = useState(false);
    const busy = progress !== null || inspect.isPending;

    async function handle(file: File | undefined) {
        if (!file || busy) return;
        if (!isXlsx(file))
            return toast.error(new ApiError(0, 'UNSUPPORTED_FILE', 'errors.UNSUPPORTED_FILE'));
        if (isTooLarge(file))
            return toast.error(new ApiError(0, 'FILE_TOO_LARGE', 'errors.FILE_TOO_LARGE'));
        setName(file.name);
        setProgress(0);
        try {
            const upload = await uploadFile(file, setProgress);
            setProgress(null);
            onReady(upload, await inspect.mutateAsync(upload.id));
        } catch (err) {
            toast.error(err);
        } finally {
            setProgress(null);
        }
    }

    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        void handle(e.dataTransfer.files[0]);
    };

    return (
        <Card
            onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
            className={`flex flex-col items-center gap-3 border-dashed py-12 text-center ${over ? 'border-accent bg-accent-soft' : ''}`}
        >
            <div className="grid h-12 w-12 place-items-center rounded-lg bg-accent-soft text-accent">
                {busy ? (
                    <FileSpreadsheet size={22} aria-hidden />
                ) : (
                    <UploadCloud size={22} aria-hidden />
                )}
            </div>
            {busy ? (
                <div className="w-full max-w-sm" role="status">
                    <p className="mb-2 truncate text-sm font-medium">
                        {progress !== null
                            ? t('import.upload.uploading', { name })
                            : t('import.upload.reading')}
                    </p>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <div
                            className="h-full rounded-full bg-accent transition-all"
                            style={{ width: `${Math.round((progress ?? 1) * 100)}%` }}
                        />
                    </div>
                </div>
            ) : (
                <>
                    <h2 className="text-md font-semibold">{t('import.upload.drop')}</h2>
                    <p className="max-w-md text-sm text-muted">{t('import.upload.hint')}</p>
                    <Button variant="primary" onClick={() => input.current?.click()}>
                        {t('import.upload.choose')}
                    </Button>
                </>
            )}
            <input
                ref={input}
                type="file"
                accept=".xlsx"
                className="sr-only"
                aria-label={t('import.upload.choose')}
                onChange={(e) => {
                    void handle(e.target.files?.[0]);
                    e.target.value = '';
                }}
            />
        </Card>
    );
}
