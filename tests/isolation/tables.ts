// Tables the data API exposes that hold no customer's data.
export const NOT_CUSTOMER_DATA: string[] = ['credit_packs', 'image_prices', 'message_fees', 'plans'];

// Tables only the server may read. A signed-in user must see nothing in
// them, not even their own business's rows.
export const SERVER_ONLY: string[] = [
  'admin_log',
  'admin_sessions',
  'ad_clicks',
  'automation_pending_executions',
  'pending_message_statuses',
  'platform_settings',
  'rate_limits',
  'webhook_events',
];
