import { LeadStatus } from '../../shared/enums/lead.enum';

export type FieldType = 'text' | 'status' | 'datetime' | 'date' | 'money';

export interface ImportField {
    key: string;
    /** English name, used inside generated files; the app translates `import.field.<key>`. */
    label: string;
    type: FieldType;
    required: boolean;
    /** Several spreadsheet columns can be joined into this field (names, addresses). */
    concat: boolean;
    /** Header spellings recognised automatically, lower case, without spaces or punctuation. */
    aliases: string[];
}

export const LEAD_FIELDS: readonly ImportField[] = [
    {
        key: 'id',
        label: 'Lead ID',
        type: 'text',
        required: true,
        concat: false,
        aliases: ['id', 'leadid', 'lead', 'leadno', 'leadnumber', 'enquiryid'],
    },
    {
        key: 'customerName',
        label: 'Customer name',
        type: 'text',
        required: true,
        concat: true,
        aliases: ['customername', 'customer', 'name', 'fullname', 'client'],
    },
    {
        key: 'phone',
        label: 'Phone',
        type: 'text',
        required: false,
        concat: false,
        aliases: ['phone', 'mobile', 'phonenumber', 'contact', 'mobilenumber'],
    },
    {
        key: 'source',
        label: 'Source',
        type: 'text',
        required: true,
        concat: false,
        aliases: ['source', 'leadsource', 'channel', 'origin'],
    },
    {
        key: 'model',
        label: 'Model',
        type: 'text',
        required: true,
        concat: true,
        aliases: ['model', 'modelinterested', 'vehicle', 'car', 'product', 'variant'],
    },
    {
        key: 'status',
        label: 'Status',
        type: 'status',
        required: true,
        concat: false,
        aliases: ['status', 'stage', 'leadstatus'],
    },
    {
        key: 'repId',
        label: 'Sales rep ID',
        type: 'text',
        required: true,
        concat: false,
        aliases: ['repid', 'assignedto', 'salesrep', 'owner', 'salesexecutive', 'salespersonid'],
    },
    {
        key: 'branchId',
        label: 'Branch ID',
        type: 'text',
        required: true,
        concat: false,
        aliases: ['branchid', 'branch', 'showroom', 'dealerid', 'outlet'],
    },
    {
        key: 'createdAt',
        label: 'Created on',
        type: 'datetime',
        required: true,
        concat: false,
        aliases: ['created', 'createdat', 'createdon', 'createddate', 'enquirydate', 'leaddate'],
    },
    {
        key: 'lastActivityAt',
        label: 'Last activity',
        type: 'datetime',
        required: false,
        concat: false,
        aliases: ['lastactivity', 'lastactivityat', 'lastcontact', 'lastupdated', 'updatedat'],
    },
    {
        key: 'expectedCloseDate',
        label: 'Expected close',
        type: 'date',
        required: false,
        concat: false,
        aliases: ['expectedclose', 'expectedclosedate', 'closedate', 'expectedclosing'],
    },
    {
        key: 'dealValue',
        label: 'Deal value',
        type: 'money',
        required: false,
        concat: false,
        aliases: ['dealvalue', 'value', 'amount', 'price', 'revenue', 'dealamount'],
    },
    {
        key: 'lostReason',
        label: 'Lost reason',
        type: 'text',
        required: false,
        concat: false,
        aliases: ['lostreason', 'reasonlost', 'lossreason', 'reason'],
    },
    {
        key: 'deliveryDate',
        label: 'Delivery date',
        type: 'date',
        required: false,
        concat: false,
        aliases: ['deliverydate', 'delivered', 'delivereddate', 'deliveredon'],
    },
];

export const STATUS_VALUES: readonly string[] = Object.values(LeadStatus);

const normaliseHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

/** First guess at which spreadsheet column feeds which field; the user can change every choice. */
export function suggestMapping(
    headers: string[],
): Record<string, { columns: string[]; separator: string }> {
    const used = new Set<string>();
    const out: Record<string, { columns: string[]; separator: string }> = {};
    for (const field of LEAD_FIELDS) {
        const match = headers.find(
            (h) => !used.has(h) && field.aliases.includes(normaliseHeader(h)),
        );
        if (match) {
            used.add(match);
            out[field.key] = { columns: [match], separator: ' ' };
        }
    }
    return out;
}
