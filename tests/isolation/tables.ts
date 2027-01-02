// Tables the data API exposes that hold no customer's data.
export const NOT_CUSTOMER_DATA: string[] = [];

// Tables only the server may read. A signed-in user must see nothing in
// them, not even their own business's rows.
export const SERVER_ONLY: string[] = [
  'automation_pending_executions',
  'pending_message_statuses',
  'rate_limits',
  'webhook_events',
];
