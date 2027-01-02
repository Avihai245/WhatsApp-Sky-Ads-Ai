# Setting up the Meta app

Sky CRM uses one Meta app for all its customers, separate from the app of
Sky Ads. Each business connects its own number in Meta's window (Embedded
Signup) and pays Meta directly.

## 1. The app

1. [developers.facebook.com](https://developers.facebook.com/apps) → **Create
   app** → use case **Connect with customers through WhatsApp** → choose the
   verified business portfolio. Name: `Sky CRM` (Meta does not allow
   "WhatsApp" in the name).
2. **App settings → Basic**: App domains `crm.skyadsai.com`; privacy policy
   `https://crm.skyadsai.com/privacy`; terms `https://crm.skyadsai.com/terms`;
   data deletion `https://crm.skyadsai.com/privacy#deletion`; icon; category
   Business. Copy **App ID** and **App secret** to `META_APP_ID` and
   `META_APP_SECRET`.
3. **WhatsApp → Configuration**: callback URL
   `https://crm.skyadsai.com/api/whatsapp/webhook`, verify token = the value
   of `META_WEBHOOK_VERIFY_TOKEN`. Subscribe to `messages`,
   `message_template_status_update`, `message_template_quality_update`,
   `message_template_components_update`, `account_update` and
   `smb_message_echoes`.
4. **Facebook Login for Business → Settings**: turn on *Login with the
   JavaScript SDK* and add `https://crm.skyadsai.com/` to the allowed domains
   and to the valid OAuth redirect URIs.
5. **Facebook Login for Business → Configurations → Create**: variation
   *WhatsApp Embedded Signup*, product *WhatsApp Cloud API*, token that does
   not expire, permissions `whatsapp_business_management` and
   `whatsapp_business_messaging`. Copy the configuration ID to
   `META_SIGNUP_CONFIG_ID`.

Until the app is approved, only people with a role in the app can connect.

## 2. What Meta has to approve

- **Business verification** of the company.
- **App review** for advanced access to both permissions. Meta asks for a
  video of each:
  - `whatsapp_business_messaging`: open a conversation in Sky CRM, send a
    message, and show it arriving on a phone.
  - `whatsapp_business_management`: create a message template in Sky CRM and
    show it in WhatsApp Manager.
- **Access verification** as a Tech Provider. Until then 10 businesses can
  connect in any 7 days; afterwards 200.

Text for the review:

> Sky CRM is a customer conversation system for small businesses. A business
> connects its own WhatsApp number through Embedded Signup. We use
> whatsapp_business_messaging to show the business its customers' messages and
> to send the replies and template messages its staff write, and
> whatsapp_business_management to read its phone number's status, subscribe to
> its events, and create and list its message templates. Each business sees
> only its own data.
