# Connecting Stripe

The admin area makes the products, prices, customer page and webhook. It needs one restricted key.

1. In Stripe open **Developers → API keys → Create restricted key**. Use test mode first.
2. Give **Write** to: Customers, Subscriptions, Checkout Sessions, Customer portal, PaymentIntents, Charges and Refunds, Products, Prices, Webhook Endpoints. Give **Read** to: Invoices, Payment Methods.
3. Open `/admin/payments`, paste the key and press connect. If a permission is missing, the page names it.
4. With a test key only the people in `ADMIN_EMAILS` can pay. Buy a plan, add to the balance, change the plan and cancel it, using card `4242 4242 4242 4242`.
5. To take real payments, paste a live key in the same place. From then on every business can pay.

The Stripe account may be shared with other products. Everything made here carries `metadata.app = sky-crm`, and events without it are ignored.

Taxes are not calculated. Decide with an accountant whether to turn on Stripe Tax before going live.
