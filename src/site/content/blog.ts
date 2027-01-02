import type { Article } from './types';

const updated = '2027-01-02';

export const ARTICLES: Article[] = [
  {
    slug: 'whatsapp-prices-explained',
    updated,
    text: {
      he: {
        title: 'כמה עולה לשלוח הודעות WhatsApp מעסק, ומה השתנה באוקטובר 2026',
        description: 'על מה Meta גובה, למה גם תשובות בשיחה פתוחה כבר לא בחינם, ואיך מורידים את החשבון.',
        body: `
Meta גובה מעסקים על הודעות שנשלחות דרך השירות העסקי שלה, ה-WhatsApp Business Platform. זה השירות שכל מערכת ניהול שיחות עובדת דרכו. הודעות שכותבים באפליקציה בטלפון נשארות בחינם.

## על מה משלמים

משלמים על כל הודעה **שנמסרה**. המחיר נקבע לפי שני דברים: סוג ההודעה והמדינה של מי שמקבל אותה.

| סוג | מתי משתמשים | מחיר יחסי |
|---|---|---|
| שיווק | מבצעים וחדשות | הגבוה ביותר |
| שירות | עדכון על הזמנה או תור | נמוך |
| אימות | קוד כניסה | נמוך |
| תשובה חופשית | שיחה עם לקוח שכתב לך | כמו שירות |

הודעות שלקוחות שולחים אליך לא עולות כלום.

## מה השתנה באוקטובר 2026

עד אז, כשלקוח כתב לעסק אפשר היה לענות לו במשך 24 שעות בלי לשלם ל-Meta. מ-1 באוקטובר 2026 גם התשובות האלה מחויבות, במחיר של הודעת שירות באותה מדינה. גם תבניות שירות שנשלחות בתוך החלון מחויבות עכשיו.

נשאר חריג אחד חשוב: כשהלקוח הגיע מלחיצה על מודעה שפותחת שיחת WhatsApp, נפתח חלון חינם שיכול להימשך עד 7 ימים.

## איך מורידים את החשבון

- **עונים בהודעה אחת מלאה.** ארבע הודעות קצרות עולות פי ארבעה מאחת.
- **שולחים למי שמתאים.** דיוור ל-300 אנשים שקנו מוצר דומה עדיף על דיוור ל-3,000.
- **לא מערבבים שיווק בעדכון.** עדכון משלוח עם קופון הופך לתבנית שיווק, והמחיר עולה.
- **מנקים מספרים שלא עובדים.** לא משלמים על הודעה שלא נמסרה, אבל היא פוגעת באיכות המספר.

## מה גובה המערכת שלך

מעבר ל-Meta, כל ספק גובה בדרך שלו: מנוי, תשלום לכל משתמש, תוספת על כל הודעה, או הכל יחד. לפני שבוחרים, מחשבים חודש אמיתי: כמה הודעות שיווק, כמה עדכונים וכמה תשובות. אצלנו יש [מחשבון](/pricing) שמראה את העמלה שלנו ואת המחיר של Meta בנפרד.

> Meta מעדכנת את המחירים כמה פעמים בשנה. המחיר הקובע הוא המחירון שלה ביום השליחה.
`,
      },
      en: {
        title: 'What business WhatsApp messages cost, and what changed in October 2026',
        description: 'What Meta charges for, why replies in an open chat are no longer free, and how to lower the bill.',
        body: `
Meta charges businesses for messages sent through its business service, the WhatsApp Business Platform. Every conversation management system works through it. Messages you write in the phone app stay free.

## What you pay for

You pay for each message that is **delivered**. Two things set the price: the type of message and the country of the person who receives it.

| Type | When it is used | Relative price |
|---|---|---|
| Marketing | Offers and news | The highest |
| Utility | An update about an order or appointment | Low |
| Authentication | A sign-in code | Low |
| Free-form reply | A chat with a customer who wrote to you | Same as utility |

Messages that customers send you cost nothing.

## What changed in October 2026

Until then, when a customer wrote to a business you could answer for 24 hours without paying Meta. Since 1 October 2026 those answers are charged too, at the utility price for that country. Utility templates sent inside the window are now charged as well.

One important exception remains: when a customer arrives by tapping an ad that opens a WhatsApp chat, a free window opens that can last up to 7 days.

## How to lower the bill

- **Answer in one full message.** Four short messages cost four times as much as one.
- **Send to people it suits.** A broadcast to 300 people who bought something similar beats one to 3,000.
- **Do not mix marketing into updates.** A delivery update with a coupon becomes a marketing template, and the price goes up.
- **Clean out numbers that do not work.** You do not pay for a message that was not delivered, but it hurts your number’s quality.

## What your system charges

On top of Meta, every provider charges in its own way: a subscription, a price per user, an addition to each message, or all of them. Before you choose, work out a real month: how many marketing messages, how many updates and how many replies. Our [calculator](/en/pricing) shows our fee and Meta’s price separately.

> Meta updates its prices several times a year. The price that counts is its price list on the day you send.
`,
      },
    },
    sources: [
      ['Meta: Pricing', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing'],
      ['Meta: Pricing for non-template messages', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages'],
    ],
  },
  {
    slug: 'whatsapp-consent',
    updated,
    text: {
      he: {
        title: 'הסכמה לדיוור ב-WhatsApp: מה חייבים לבקש ואיך',
        description: 'מה Meta דורשת, מה אומר החוק בישראל, ואיך אוספים הסכמה בלי להציק.',
        body: `
לשלוח הודעת שיווק למי שלא ביקש זו הדרך המהירה ביותר לאבד מספר WhatsApp. אנשים חוסמים ומדווחים, האיכות של המספר יורדת, ו-Meta מגבילה אותו. ויש גם חוק.

## מה Meta דורשת

- האדם נתן לעסק את המספר שלו.
- הוא הסכים לקבל מהעסק הודעות, והיה ברור לו **מי** ישלח.
- מי שמבקש להפסיק, מפסיקים לשלוח לו. גם אם ביקש בטלפון או בחנות.

## מה אומר החוק בישראל

סעיף 30א לחוק התקשורת אוסר לשלוח דבר פרסומת בלי הסכמה מפורשת מראש, ומחייב לאפשר לנמען לסרב להמשיך ולקבל. יש חריג מוגבל ללקוח קיים, עם כמה תנאים שצריכים להתקיים יחד. בית משפט יכול לפסוק עד 1,000 ש״ח להודעה בלי הוכחת נזק.

החוק נכתב לפני ש-WhatsApp היה כלי עסקי ומונה אמצעים כמו SMS ומייל. עדיף לנהוג לפיו גם ב-WhatsApp.

> זה מידע כללי ולא ייעוץ משפטי. במקרה מסוים כדאי לשאול עורך דין. במדינות אחרות יש חוקים משלהן.

## איך מבקשים

נוסח טוב אומר שלושה דברים: מי שולח, מה יישלח, ואיך מפסיקים. לדוגמה:

> ״אני רוצה לקבל מסטודיו נועה עדכונים ומבצעים ב-WhatsApp. אפשר להפסיק בכל רגע בתשובה ׳הסר׳.״

איפה שמים אותו:

- תיבת סימון ריקה בטופס באתר. לא מסומנת מראש.
- שאלה בסוף שיחת שירות: ״רוצה שנעדכן אותך כשיהיה מבצע?״
- שלט ליד הקופה עם קוד QR שפותח שיחה.

## איך שומרים הוכחה

רושמים מי הסכים, מתי ואיפה. ב-Sky CRM אפשר להוסיף תגית ״אישר דיוור״ ושדה עם התאריך, ולשלוח דיוור רק לתגית הזאת. אם ההסכמה ניתנה בשיחה, השיחה עצמה נשמרת.

## כשמישהו מבקש להפסיק

מסירים את התגית באותו יום. אפשר לבנות אוטומציה שעושה את זה לבד כשמישהו כותב ״הסר״, ומאשרת לו שזה טופל.
`,
      },
      en: {
        title: 'Consent for WhatsApp messages: what to ask for and how',
        description: 'What Meta requires, what the law in Israel says, and how to collect consent without being a nuisance.',
        body: `
Sending marketing to people who did not ask for it is the fastest way to lose a WhatsApp number. People block and report, the number’s quality drops, and Meta limits it. There are laws too.

## What Meta requires

- The person gave the business their number.
- They agreed to receive messages from the business, and it was clear **who** would write.
- When someone asks to stop, you stop. Also when they asked by phone or in the shop.

## What the law in Israel says

Section 30A of the Communications Law forbids sending advertising without explicit consent in advance, and requires a way to refuse further messages. There is a limited exception for existing customers, with several conditions that must all be met. A court can award up to 1,000 shekels per message without proof of damage.

The law was written before WhatsApp was a business tool, and it lists means such as text messages and email. It is wiser to follow it on WhatsApp too.

> This is general information, not legal advice. For a particular case, ask a lawyer. Other countries have their own laws, such as the GDPR and ePrivacy rules in Europe and the TCPA in the United States.

## How to ask

A good request says three things: who will write, what they will send, and how to stop. For example:

> “I want to get news and offers from Studio Noa on WhatsApp. I can stop at any time by answering STOP.”

Where to put it:

- An empty checkbox in a form on your site. Never ticked in advance.
- A question at the end of a service chat: “Shall we let you know when there is a sale?”
- A sign at the till with a QR code that opens a chat.

## How to keep proof

Write down who agreed, when and where. In Sky CRM you can add a tag such as “agreed to messages” and a field with the date, and send broadcasts only to that tag. If consent was given in a chat, the chat itself is kept.

## When someone asks to stop

Remove the tag the same day. You can build an automation that does it by itself when someone writes “stop”, and confirms that it is done.
`,
      },
    },
    sources: [
      ['Meta: Getting opt-in', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/getting-opt-in'],
      ['WhatsApp Business Messaging Policy', 'https://whatsappbusiness.com/policy/'],
      ['כל זכות: פיצוי בגין משלוח דברי פרסומת', 'https://www.kolzchut.org.il/he/פיצוי_בגין_משלוח_דברי_פרסומת_ללא_הסכמה_של_הנמען_(חוק_הספאם)'],
      ['הכנסת: נוסח סעיף 30א', 'https://fs.knesset.gov.il//17/law/17_lsr_299991.pdf'],
    ],
  },
  {
    slug: 'app-or-platform',
    updated,
    text: {
      he: {
        title: 'אפליקציית WhatsApp Business או מערכת לניהול שיחות?',
        description: 'מתי האפליקציה החינמית מספיקה, מה הסימנים שהגיע הזמן לעבור, ואיך עושים את זה בלי לאבד את המספר.',
        body: `
אפליקציית WhatsApp Business טובה, והיא בחינם. הרבה עסקים לא צריכים יותר ממנה. כך יודעים באיזה צד נמצאים.

## מתי האפליקציה מספיקה

- אדם אחד או שניים עונים לכל הלקוחות.
- יש עד כמה עשרות שיחות ביום, ואף אחת לא נופלת.
- לא שולחים דיוורים, או שולחים לרשימה קטנה של אנשים ששמרו את המספר שלך.

במקרה כזה נשארים. אין סיבה לשלם.

## סימנים שהגיע הזמן לעבור

- **״מי ענה לו?״** שואלים את זה יותר מפעם בשבוע.
- לקוח קיבל שתי תשובות שונות משני אנשים, או לא קיבל בכלל.
- הטלפון של העסק אצל מישהו שיצא לחופש.
- אתם מחפשים מה סוכם עם לקוח ולא מוצאים.
- רוצים לדעת כמה פניות הגיעו וכמה הפכו למכירה, ואין איפה לראות.

## מה ההבדל

| | האפליקציה | מערכת שמחוברת לשירות העסקי |
|---|---|---|
| מי עונה | המכשירים שמקושרים לחשבון אחד | כל איש צוות עם משתמש והרשאות |
| לקוחות | שמות ותוויות | כרטיס לקוח, תגיות, שדות ועסקאות |
| דיוור | רשימות תפוצה | תבניות מאושרות, עם נתוני קריאה ותשובה |
| אוטומציה | הודעת פתיחה והודעת היעדרות | כללים, תסריטים עם כפתורים וסוכן AI |
| מחיר | בחינם | מנוי, והודעות בתשלום |

## צריך לוותר על האפליקציה?

לא. Meta מאפשרת לחבר מספר שפעיל באפליקציית WhatsApp Business ולהמשיך להשתמש בו בטלפון במקביל. יש כמה שינויים שכדאי להכיר מראש, למשל רשימות התפוצה נפתחות לקריאה בלבד. כתבנו עליהם [במדריך](/guides/keep-using-your-phone).

## איך עוברים בשקט

1. מתחילים תקופת ניסיון ומחברים את המספר בשעה רגועה.
2. מזמינים אדם אחד נוסף ועובדים כך שבוע.
3. מוסיפים תשובות מוכנות לחמש השאלות שחוזרות הכי הרבה.
4. רק אז מזמינים את כולם ובונים אוטומציה ראשונה.
`,
      },
      en: {
        title: 'The WhatsApp Business app, or a system for managing conversations?',
        description: 'When the free app is enough, the signs that it is time to move, and how to do it without losing your number.',
        body: `
The WhatsApp Business app is good, and it is free. Many businesses need nothing more. This is how to tell which side you are on.

## When the app is enough

- One or two people answer all customers.
- There are up to a few dozen conversations a day, and none gets lost.
- You send no broadcasts, or send to a small list of people who saved your number.

If so, stay. There is no reason to pay.

## Signs that it is time to move

- **“Who answered them?”** You ask this more than once a week.
- A customer got two different answers from two people, or none at all.
- The business phone is with someone who is on holiday.
- You look for what was agreed with a customer and cannot find it.
- You want to know how many enquiries came in and how many became sales, and there is nowhere to look.

## What is different

| | The app | A system on the business platform |
|---|---|---|
| Who answers | The devices linked to one account | Every team member, with a user and permissions |
| Customers | Names and labels | A customer card, tags, fields and deals |
| Broadcasts | Broadcast lists | Approved templates, with read and reply figures |
| Automation | A greeting and an away message | Rules, flows with buttons and an AI agent |
| Price | Free | A subscription, and paid messages |

## Do you have to give up the app?

No. Meta lets you connect a number that is active in the WhatsApp Business app and keep using it on the phone. A few things change and are worth knowing in advance, such as broadcast lists becoming read-only. We wrote about them [in a guide](/en/guides/keep-using-your-phone).

## How to move calmly

1. Start a trial and connect the number at a quiet hour.
2. Invite one more person and work that way for a week.
3. Add quick replies for the five questions that come up most.
4. Only then invite everyone and build your first automation.
`,
      },
    },
    sources: [
      ['Meta: Onboarding WhatsApp Business app users', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users'],
    ],
  },
  {
    slug: 'the-24-hour-window',
    updated,
    text: {
      he: {
        title: 'חלון 24 השעות ב-WhatsApp: איך לא לפספס לקוח',
        description: 'מה החלון הזה, למה הוא קיים, ומה עושים כשהוא נסגר באמצע מכירה.',
        body: `
לקוחה שאלה על מחיר ביום שלישי בערב. ענית ביום חמישי בבוקר, וההודעה לא יצאה. זה חלון 24 השעות.

## הכלל

כשלקוח כותב לך, או מתקשר אליך ב-WhatsApp, נפתח חלון של 24 שעות. בתוכו אפשר לכתוב לו כל דבר. כל הודעה חדשה שלו מתחילה את 24 השעות מחדש. אחרי שהחלון נסגר, אפשר לשלוח רק תבנית ש-Meta אישרה מראש.

הכלל חל על עסקים שעובדים דרך השירות העסקי של Meta, ולא על הודעות שכותבים באפליקציה בטלפון.

## למה הוא קיים

כדי שעסקים לא יכתבו לאנשים מתי שבא להם. בגללו אנשים עדיין פותחים הודעות ב-WhatsApp, וזה עובד גם לטובתך.

## איך לא לפספס

- **מסתכלים קודם על מה שנסגר.** ב-Sky CRM אפשר לסנן לשיחות שהחלון שלהן עומד להיסגר, ומתחילים מהן.
- **עונים גם בלי תשובה מלאה.** ״קיבלנו, בודקים וחוזרים אליך מחר״ עדיף על שתיקה. אבל שימו לב: ההודעה שלך לא מאריכה את החלון. רק תשובה של הלקוח מאריכה אותו.
- **מסיימים בשאלה.** ״מתאים לך בבוקר או אחר הצהריים?״ מזמין תשובה, והתשובה פותחת חלון חדש.

## כשהחלון כבר נסגר

שולחים תבנית קצרה שממשיכה את השיחה. למשל:

> ״היי דנה, כאן סטודיו נועה. שאלת אותנו על מחיר לצילומי משפחה ויש לנו תשובה. מתי נוח לדבר?״

מכינים אחת כזו מראש ומאשרים אותה לפני שצריך. ברגע שהלקוחה עונה, החלון נפתח שוב וממשיכים כרגיל.

אם התבנית כוללת מבצע, היא נחשבת שיווק וצריך לה הסכמה.

## מה למדוד

שני מספרים מספיקים: כמה זמן עובר עד התשובה הראשונה, וכמה שיחות נסגרו בלי תשובה. הראשון מופיע בעמוד הבית של Sky CRM.
`,
      },
      en: {
        title: 'The 24-hour window on WhatsApp: how not to lose a customer',
        description: 'What the window is, why it exists, and what to do when it closes in the middle of a sale.',
        body: `
A customer asked about a price on Tuesday evening. You answered on Thursday morning, and the message did not go out. That is the 24-hour window.

## The rule

When a customer writes to you, or calls you on WhatsApp, a 24-hour window opens. Inside it you can write anything. Each new message from them starts the 24 hours again. After the window closes, you can send only a template that Meta approved in advance.

The rule applies to businesses that work through Meta’s business platform, and not to messages you write in the phone app.

## Why it exists

So that businesses do not write to people whenever they feel like it. It is the reason people still open WhatsApp messages, and that works in your favour too.

## How not to miss it

- **Look first at what is about to close.** In Sky CRM you can filter to conversations whose window is closing, and start there.
- **Answer even without a full answer.** “Got it, we are checking and will get back to you tomorrow” beats silence. But note: your message does not extend the window. Only the customer’s answer does.
- **End with a question.** “Does morning or afternoon suit you?” invites an answer, and the answer opens a new window.

## When the window has already closed

Send a short template that continues the conversation. For example:

> “Hi Dana, this is Studio Noa. You asked about a price for family photos and we have an answer. When is a good time to talk?”

Prepare one and have it approved before you need it. As soon as the customer answers, the window opens again and you carry on as usual.

If the template includes an offer, it counts as marketing and needs consent.

## What to measure

Two numbers are enough: how long it takes until the first answer, and how many conversations closed without one. The first is on the Sky CRM dashboard.
`,
      },
    },
    sources: [
      ['Meta: Pricing for non-template messages', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages'],
      ['WhatsApp Business Messaging Policy', 'https://whatsappbusiness.com/policy/'],
    ],
  },
];
