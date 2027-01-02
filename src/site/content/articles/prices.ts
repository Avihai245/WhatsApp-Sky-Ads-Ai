import type { Article } from '../types';

export const PRICES: Article = {
  slug: 'whatsapp-prices-explained',
  updated: '2027-01-02',
  cover: 'broadcast',
  text: {
    he: {
      title: 'כמה עולה לשלוח הודעות WhatsApp מעסק ב-2027',
      description: 'על מה Meta גובה, מה נשאר בחינם, המחירים לישראל, דוגמה מלאה של חודש אחד, ושבע דרכים להוריד את החשבון.',
      body: `
הודעת שיווק לנמען בישראל עולה כ-3.5 סנט, והודעת שירות, קוד כניסה או תשובה עולים כחצי סנט. אלה המחירים של Meta מ-1 בינואר 2027, לפני מס. 1,000 התשובות הראשונות בכל חודש בחינם, והודעות שלקוחות שולחים אליך לא עולות כלום. מעל זה מוסיפים את מה שגובה המערכת שלך.

המחירים חלים על הודעות שנשלחות דרך WhatsApp Business Platform, השירות של Meta שכל מערכת לניהול שיחות עובדת דרכו. הודעות שכותבים באפליקציה בטלפון נשארות בחינם.

## על מה משלמים

משלמים על כל הודעה **שנמסרה**. אם המספר שגוי או שהטלפון חסם אותך, לא משלמים. שני דברים קובעים את המחיר: סוג ההודעה, והמדינה של מי שמקבל אותה. לא המדינה שלך.

| סוג | מתי משתמשים | מחיר לישראל |
|---|---|---|
| שיווק | מבצעים, חדשות, הזמנה לחזור | 3.53 סנט |
| שירות | עדכון על הזמנה, תור או תשלום | 0.53 סנט |
| אימות | קוד כניסה חד-פעמי | 0.53 סנט |
| תשובה | שיחה עם לקוח שכתב לך | 0.53 סנט, אחרי 1,000 בחינם |

הסנטים הם של דולר אמריקאי. Meta מעדכנת את המחירון בתחילת כל רבעון, ולכן לפני החלטה גדולה בודקים את [עמוד המחירים שלה](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing).

### איך המחיר משתנה בין מדינות

ההבדלים גדולים. הודעת שיווק לארצות הברית מופיעה במחירון ב-2.5 סנט, אבל Meta לא מוסרת כרגע הודעות שיווק למספרים אמריקאים. בבריטניה זה 6.35 סנט, ובצרפת 8.59 סנט. עסק שמוכר לכמה מדינות מחשב כל אחת בנפרד.

## מה השתנה באוקטובר 2026

עד אז, כשלקוח כתב לעסק אפשר היה לענות לו במשך 24 שעות בלי לשלם ל-Meta. [מ-1 באוקטובר 2026](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages) גם התשובות האלה מחויבות, במחיר של הודעת שירות. גם תבניות שירות שנשלחות בזמן שיחה פתוחה, שהיו בחינם, מחויבות עכשיו.

שני דברים מרככים את השינוי:

- **1,000 תשובות בחינם בחודש, לכל מספר.** מה שלא נוצל לא עובר לחודש הבא.
- **שיחות שהתחילו ממודעה.** לקוח שלחץ בטלפון על מודעה שפותחת שיחת WhatsApp, וקיבל תשובה בתוך 24 שעות, פותח חלון של עד 7 ימים. בחלון הזה כל ההודעות שלך אליו בחינם, גם שיווק.

עסק קטן ששולח פחות מ-1,000 תשובות בחודש כמעט לא מרגיש את השינוי. מי שמרגיש הוא עסק שמנהל אלפי שיחות, או מי שכותב כל משפט בהודעה נפרדת.

## דוגמה מלאה: חודש אחד של חנות

החנות מוכרת רק בישראל. בחודש אחד היא שולחת:

- דיוור אחד ל-1,000 לקוחות שהסכימו.
- 1,500 עדכונים על הזמנות ומשלוחים.
- 2,000 תשובות ללקוחות ששאלו.

| מה | חישוב | סכום |
|---|---|---|
| שיווק | 1,000 × 3.53 סנט | 35.30 דולר |
| עדכונים | 1,500 × 0.53 סנט | 7.95 דולר |
| תשובות | 1,000 בחינם, ועוד 1,000 × 0.53 סנט | 5.30 דולר |
| **סך הכול ל-Meta** | | **48.55 דולר** |

רואים מיד איפה הכסף: הדיוור הוא פחות מרבע מההודעות, וכמעט שלושה רבעים מהחשבון. לכן כמעט כל חיסכון מתחיל בשאלה למי שולחים שיווק.

### מה מוסיפה המערכת

אצלנו, לאותו חודש, העמלות הן 2 סנט לשיווק, 0.8 לעדכון ו-0.6 לתשובה. זה יוצא 20 ועוד 12 ועוד 12, כלומר 44 דולר, ומעליהם מנוי של 4.90 עד 19.90 דולר. ביחד עם Meta, עם המסלול האמצעי, החודש הזה עולה 102.45 דולר לפני מס.

אפשר להכניס את המספרים שלך ל[מחשבון שלנו](/pricing). הוא מציג את החלק שלנו ואת החלק של Meta בנפרד.

## מה בודקים אצל כל ספק

ספקים גובים בדרכים שונות, וקשה להשוות בלי לפרק את המחיר.

1. **מנוי.** לכל הצוות או לכל משתמש? חמישה אנשים ב-15 דולר הם 75.
2. **תוספת על הודעות.** כמה, ועל אילו סוגים? האם גם על תשובות?
3. **המחיר של Meta.** האם משלמים אותו ישירות ל-Meta, או דרך הספק? אם דרכו, האם זה אותו מחיר?
4. **תוספות.** יש ספקים שגובים בנפרד על בוט, על מספר נוסף או על תמיכה.
5. **מה קורה כשלא שולחים.** חודש שקט צריך לעלות פחות מחודש עמוס.

מבקשים מכל ספק לחשב את אותו חודש לדוגמה. מי שלא מוכן, אומר לך משהו.

## שבע דרכים להוריד את החשבון

1. **שולחים למי שמתאים.** דיוור ל-300 אנשים שקנו מוצר דומה עולה כ-10 דולר ב-Meta. אותו דיוור ל-3,000 עולה יותר מ-100, ובדרך כלל מביא יותר חסימות ולא יותר מכירות.
2. **לא מערבבים שיווק בעדכון.** עדכון משלוח עם קופון הופך לתבנית שיווק, והמחיר קופץ כמעט פי שבעה.
3. **עונים בהודעה אחת מלאה.** ארבע הודעות קצרות נספרות כארבע. זה חשוב ממש רק אחרי ש-1,000 החינמיות נגמרו.
4. **נותנים ללקוח לכתוב ראשון.** קישור או קוד QR שפותח שיחה עולה אפס, והתשובה זולה בהרבה מהודעת שיווק.
5. **מפרסמים עם מודעות שפותחות שיחה.** את המודעה משלמים, אבל ההודעות בחלון של 7 הימים בחינם.
6. **מסירים מספרים ישנים.** על הודעה שלא נמסרה לא משלמים, אבל היא מקלקלת את הנתונים שלפיהם מחליטים.
7. **שולחים עדכון אחד במקום שלושה.** ״ההזמנה יצאה, תגיע מחר בין 10 ל-14״ מחליף שלוש הודעות נפרדות.

מה שלא כדאי לחסוך עליו: תשובות ללקוחות שרוצים לקנות. חצי סנט לתשובה הוא המחיר הזול ביותר בכל תהליך המכירה.

## טעויות בחישוב

- **מחשבים לפי מספר האנשים ברשימה.** חלק מההודעות לא יימסר. Meta גם מגבילה כמה הודעות שיווק כל אדם מקבל מכל העסקים יחד.
- **שוכחים את המע״מ.** המחירונים מוצגים בלי מס.
- **מניחים שכל ההודעות של שירות יאושרו כשירות.** Meta יכולה לסווג תבנית מחדש כשיווק. מסתכלים על הסוג אחרי האישור, לא לפניו.
- **משווים ל-SMS לפי הודעה אחת.** ב-WhatsApp משלמים פעם אחת על הודעה ארוכה עם תמונה. SMS ארוך נספר ככמה הודעות.

## אמצעי תשלום: מה קורה בלעדיו

Meta גובה ישירות מהעסק, בכרטיס שמוסיפים בניהול WhatsApp שלה. בלי כרטיס אי אפשר לשלוח תבניות בתשלום, ומאוקטובר 2026 גם תשובות עלולות להיעצר אחרי ש-1,000 החינמיות נגמרו. מוסיפים כרטיס מיד אחרי חיבור המספר, גם אם לא מתכננים דיוור. ההסבר המלא נמצא ב[מדריך על מסלול, יתרה וחיוב](/guides/plan-and-balance).

## שאלות נפוצות

### כמה עולה הודעה אחת מהאפליקציה בטלפון?

כלום. התשלום חל רק על הודעות שנשלחות דרך השירות העסקי, כלומר מתוך מערכת.

### משלמים על הודעה שלא נקראה?

כן, אם היא נמסרה לטלפון. לא משלמים אם היא לא נמסרה.

### הודעה עם תמונה עולה יותר?

לא. המחיר הוא להודעה, ולא לפי אורך או קובץ.

### יש הנחה על כמות?

ב-Meta יש מדרגות הנחה להודעות שירות ואימות, לפי כמות חודשית בכל מדינה. להודעות שיווק ולתשובות אין. אצלנו העמלה על הודעות שיווק יורדת ל-1.5 סנט מעל 5,000 בחודש.

### מתי המחירים משתנים?

Meta מעדכנת בתחילת רבעון ומפרסמת מראש. המחיר הקובע הוא המחירון ביום השליחה.

## לסיכום

רוב החשבון מגיע מהודעות שיווק, וכל השאר זול. לכן שולחים שיווק רק למי שיש סיכוי שיקנה, עונים לכל השאר בלי לחשוש, ומוודאים שהמערכת מציגה את העמלה שלה בנפרד. כדי לראות מספר לעסק שלך, [מכניסים את הכמויות למחשבון](/pricing).
`,
    },
    en: {
      title: 'What business WhatsApp messages cost in 2027',
      description: 'What Meta charges for, what is still free, sample prices by country, a full example of one month, and seven ways to lower the bill.',
      body: `
The price of a WhatsApp message depends on its type and on the recipient’s country. To a person in Israel, for example, a marketing message costs about 3.5 US cents, and an update, a sign-in code or a reply costs about half a cent. These are Meta’s prices of 1 January 2027, before tax. The first 1,000 replies each month are free, and messages that customers send you cost nothing. On top of that comes whatever your system charges.

These prices apply to messages sent through the WhatsApp Business Platform, the Meta service that every conversation management system works through. Messages you write in the phone app stay free.

## What you pay for

You pay for each message that is **delivered**. If the number is wrong or the person has blocked you, you do not pay. Two things set the price: the type of message, and the country of the person who receives it. Not your own country.

| Type | When it is used | Price to Israel |
|---|---|---|
| Marketing | Offers, news, an invitation to come back | 3.53 cents |
| Utility | An update about an order, appointment or payment | 0.53 cents |
| Authentication | A one-time sign-in code | 0.53 cents |
| Reply | A chat with a customer who wrote to you | 0.53 cents, after 1,000 free |

The cents are US cents. Meta updates its price list at the start of each quarter, so check [its pricing page](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) before a large decision.

### How the price changes between countries

The differences are large. A marketing message to the United States is listed at 2.5 cents, but Meta does not currently deliver marketing messages to American numbers. In the United Kingdom it is 6.35 cents, and in France 8.59 cents. A business that sells to several countries works out each one separately.

## What changed in October 2026

Until then, when a customer wrote to a business you could answer for 24 hours without paying Meta. [Since 1 October 2026](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages) those replies are charged too, at the price of a utility message. Utility templates sent during an open conversation, which used to be free, are charged as well.

Two things soften the change:

- **1,000 free replies a month for each number.** What you do not use does not carry over.
- **Conversations that began with an ad.** A customer who taps an ad that opens a WhatsApp chat on their phone, and gets an answer within 24 hours, opens a window of up to 7 days. Inside it all your messages to them are free, marketing included.

A small business that sends fewer than 1,000 replies a month hardly notices the change. Those who notice are businesses with thousands of conversations, and people who write each sentence as a separate message.

## A full example: one month of a shop

The shop sells only in Israel. In one month it sends:

- One broadcast to 1,000 customers who agreed.
- 1,500 updates about orders and deliveries.
- 2,000 replies to customers who asked something.

| What | How | Sum |
|---|---|---|
| Marketing | 1,000 × 3.53 cents | 35.30 dollars |
| Updates | 1,500 × 0.53 cents | 7.95 dollars |
| Replies | 1,000 free, then 1,000 × 0.53 cents | 5.30 dollars |
| **Total to Meta** | | **48.55 dollars** |

You can see at once where the money is: the broadcast is less than a quarter of the messages and almost three quarters of the bill. That is why nearly every saving begins with the question of who gets your marketing.

### What the system adds

With us, for the same month, the fees are 2 cents for marketing, 0.8 for an update and 0.6 for a reply. That makes 20 plus 12 plus 12, which is 44 dollars, and on top of it a subscription of 4.90 to 19.90 dollars. Together with Meta, on the middle plan, this month costs 102.45 dollars before tax.

You can put your own numbers into [our calculator](/en/pricing). It shows our part and Meta’s part separately.

## What to check with each provider

Providers charge in different ways, and it is hard to compare without taking the price apart.

1. **The subscription.** For the whole team or per user? Five people at 15 dollars are 75.
2. **An addition to messages.** How much, and on which types? On replies too?
3. **Meta’s price.** Do you pay it directly to Meta, or through the provider? If through them, is it the same price?
4. **Extras.** Some providers charge separately for a bot, for another number or for support.
5. **What happens when you send nothing.** A quiet month should cost less than a busy one.

Ask each provider to work out the same sample month. If one of them will not, that tells you something.

## Seven ways to lower the bill

1. **Send to people it suits.** In Israel, a broadcast to 300 people who bought something similar costs about 10 dollars at Meta. The same broadcast to 3,000 costs more than 100, and usually brings more blocks rather than more sales.
2. **Do not mix marketing into updates.** A delivery update with a coupon becomes a marketing template, and in Israel the price goes up almost seven times.
3. **Answer in one full message.** Four short messages count as four. This only really matters once the 1,000 free ones are used.
4. **Let the customer write first.** A link or a QR code that opens a chat costs nothing, and a reply is far cheaper than a marketing message.
5. **Advertise with ads that open a chat.** You pay for the ad, but messages in the 7-day window are free.
6. **Remove old numbers.** You do not pay for a message that was not delivered, but it spoils the figures you base decisions on.
7. **Send one update instead of three.** “Your order is on its way and arrives tomorrow between 10 and 14” replaces three separate messages.

What is not worth saving on: replies to customers who want to buy. Half a cent for a reply is the cheapest step in the whole sale.

## Mistakes in the sums

- **Counting by the number of people on the list.** Some messages will not be delivered. Meta also limits how many marketing messages each person gets from all businesses together.
- **Forgetting VAT or sales tax.** Price lists are shown without tax.
- **Assuming every update is approved as utility.** Meta can classify a template again as marketing. Look at the type after approval, not before.
- **Comparing with SMS by single message.** On WhatsApp you pay once for a long message with a picture. A long SMS counts as several messages.

## A payment method, and what happens without one

Meta charges the business directly, on a card you add in its WhatsApp Manager. Without a card you cannot send paid templates, and since October 2026 replies may also stop once the 1,000 free ones are used. Add a card right after you connect the number, even if you plan no broadcasts. The full explanation is in [the guide to plan, balance and charges](/en/guides/plan-and-balance).

## Common questions

### What does one message from the phone app cost?

Nothing. The charge applies only to messages sent through the business platform, which means from a system.

### Do I pay for a message that was not read?

Yes, if it was delivered to the phone. You do not pay if it was not delivered.

### Does a message with a picture cost more?

No. The price is per message, not by length or file.

### Is there a volume discount?

Meta has discount tiers for utility and authentication messages, by monthly volume in each country. There are none for marketing messages or replies. Our own fee for marketing messages drops to 1.5 cents above 5,000 a month.

### When do prices change?

Meta updates them at the start of a quarter and publishes them in advance. The price that counts is the price list on the day you send.

## In short

Most of the bill comes from marketing messages, and everything else is cheap. So send marketing only to people who are likely to buy, answer everyone else without worrying, and make sure your system shows its own fee separately. To see a figure for your business, [put your volumes into the calculator](/en/pricing).
`,
    },
  },
  sources: [
    ['Meta: Pricing', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing'],
    ['Meta: Pricing for non-template messages', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages'],
    ['Meta: Per-user marketing template message limits', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/per-user-limits/'],
  ],
};
