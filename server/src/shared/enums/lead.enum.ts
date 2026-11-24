/** Order matters: it is the sales funnel from first contact to delivery. `lost` can happen at any step. */
export enum LeadStatus {
    New = 'new',
    Contacted = 'contacted',
    TestDrive = 'test_drive',
    Negotiation = 'negotiation',
    OrderPlaced = 'order_placed',
    Delivered = 'delivered',
    Lost = 'lost',
}

export const FUNNEL_STAGES: readonly LeadStatus[] = [
    LeadStatus.New,
    LeadStatus.Contacted,
    LeadStatus.TestDrive,
    LeadStatus.Negotiation,
    LeadStatus.OrderPlaced,
    LeadStatus.Delivered,
];

/** A lead is "open" while it can still become a delivery. */
export const OPEN_STATUSES: readonly LeadStatus[] = FUNNEL_STAGES.filter(
    (s) => s !== LeadStatus.Delivered,
);

export enum RepRole {
    BranchManager = 'branch_manager',
    SalesOfficer = 'sales_officer',
}
