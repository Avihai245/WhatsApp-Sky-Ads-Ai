import type { Article } from './types';

const updated = '2027-01-02';

export const GUIDES: Article[] = [
  {
    slug: 'connect-your-number',
    updated,
    text: {
      he: {
        title: 'איך מחברים את מספר ה-WhatsApp',
        description: 'מה להכין, מה קורה בחלון של Meta, ומה לבדוק אחרי החיבור.',
        body: `
החיבור נעשה בחלון של Meta ולוקח כמה דקות. בסופו, כל הודעה חדשה למספר של העסק מופיעה ב-Sky CRM.

## מה להכין

- **משתמש פייסבוק שמנהל את העסק.** אם אין לעסק תיק עסקי ב-Meta, החלון יציע ליצור אחד.
- **מספר טלפון.** מספר שכבר פעיל באפליקציית WhatsApp Business, או מספר חדש שאפשר לקבל בו הודעת SMS או שיחה.
- **כרטיס אשראי ל-Meta.** Meta גובה את המחיר שלה על הודעות ישירות מהעסק. אפשר להוסיף אותו גם אחרי החיבור.

> מספר שפעיל באפליקציית WhatsApp הרגילה, זו שאינה Business, אי אפשר לחבר כמו שהוא. קודם מעבירים אותו לאפליקציית WhatsApp Business.

## החיבור

1. נכנסים ל**הגדרות**, ואז ל-**WhatsApp**, ולוחצים על **חיבור דרך Meta**.
2. בחלון שנפתח נכנסים עם פייסבוק ובוחרים את העסק.
3. בוחרים את המספר, או מזינים מספר חדש ומאמתים אותו בקוד.
4. מאשרים את ההרשאות. כולן נדרשות כדי לשלוח ולקבל הודעות.
5. החלון נסגר, והמספר מופיע כמחובר.

## איך יודעים שזה עובד

שולחים הודעה למספר של העסק מטלפון אחר. היא אמורה להופיע במסך **שיחות** תוך כמה שניות. אחר כך עונים מהמערכת ובודקים שהתשובה הגיעה לטלפון.

## אם משהו לא עבד

- **החלון לא נפתח.** חוסם פרסומות או חוסם חלונות קופצים עוצר אותו. מכבים אותו לאתר שלנו ומנסים שוב.
- **המערכת מבקשת קוד בן 6 ספרות.** למספר כבר הוגדר אימות דו-שלבי. זה הקוד שנבחר אז. אם שכחת אותו, אפשר להחליף אותו בניהול WhatsApp של Meta, בהגדרות המספר.
- **אין הרשאה.** המשתמש שנכנסת איתו לא מנהל את העסק ב-Meta. מבקשים הרשאה ממי שכן, או נכנסים עם המשתמש שלו.

רק בעל החשבון או מנהל יכולים לחבר ולנתק מספר.
`,
      },
      en: {
        title: 'How to connect your WhatsApp number',
        description: 'What to have ready, what happens in Meta’s window, and what to check afterwards.',
        body: `
You connect in a window from Meta, and it takes a few minutes. After that, every new message to your business number appears in Sky CRM.

## What to have ready

- **A Facebook user that manages the business.** If the business has no portfolio at Meta yet, the window offers to create one.
- **A phone number.** One that is already active in the WhatsApp Business app, or a new one that can receive a text message or a call.
- **A payment card for Meta.** Meta charges its own price for messages directly to your business. You can add the card after connecting.

> A number that is active in the regular WhatsApp app, not WhatsApp Business, cannot be connected as it is. Move it to the WhatsApp Business app first.

## Connecting

1. Open **Settings**, then **WhatsApp**, and choose **Connect with Meta**.
2. In the window, sign in with Facebook and choose the business.
3. Choose the number, or enter a new one and confirm it with a code.
4. Approve the permissions. All of them are needed to send and receive messages.
5. The window closes and the number is shown as connected.

## How to know it works

Send a message to the business number from another phone. It should appear in the **Inbox** within seconds. Then answer from Sky CRM and check that the answer reached the phone.

## If something did not work

- **The window does not open.** An ad blocker or a pop-up blocker is stopping it. Turn it off for our site and try again.
- **You are asked for a 6-digit PIN.** The number already has two-step verification, and this is the PIN chosen back then. If you forgot it, change it in Meta’s WhatsApp Manager, in the number’s settings.
- **No permission.** The user you signed in with does not manage the business at Meta. Ask someone who does for access, or sign in with their user.

Only the owner or an admin can connect and disconnect a number.
`,
      },
    },
    sources: [
      ['Meta: Onboarding WhatsApp Business app users', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users'],
    ],
  },
  {
    slug: 'keep-using-your-phone',
    updated,
    text: {
      he: {
        title: 'ממשיכים עם האפליקציה בטלפון, במקביל ל-Sky CRM',
        description: 'מה נשאר אותו דבר, מה משתנה באפליקציה, ומה חשוב לא לשכוח.',
        body: `
מספר שפעיל באפליקציית WhatsApp Business יכול לעבוד גם ב-Sky CRM. מה ששולחים מהטלפון מופיע במערכת, ומה ששולחים מהמערכת מופיע בטלפון.

## לפני שמחברים

מעדכנים את האפליקציה לגרסה האחרונה. Meta דורשת גרסה 2.24.17 לפחות.

## מה משתנה באפליקציה

| מה | אחרי החיבור |
|---|---|
| שיחות רגילות | ממשיכות לעבוד, ומופיעות בשני המקומות |
| רשימות תפוצה | נפתחות לקריאה בלבד. דיוור שולחים מ-Sky CRM |
| הודעות נעלמות, צפייה חד-פעמית ומיקום חי | כבויים בשיחות עם לקוח אחד |
| קבוצות | נשארות באפליקציה בלבד ולא מופיעות במערכת |
| מכשירים מקושרים, כמו WhatsApp Web | מתנתקים בחיבור. אפשר לקשר שוב, חוץ מאפליקציית Windows ומשעוני Wear OS |

## היסטוריה

בזמן החיבור Meta שואלת אם להעביר את השיחות הקודמות. אם מאשרים, עד 180 הימים האחרונים יכולים לעבור. קבצים ותמונות עוברים רק מ-14 הימים האחרונים. ההעברה יכולה לקחת זמן.

## מה עולה כסף

הודעות שכותבים באפליקציה בטלפון נשארות בחינם. הודעות שנשלחות מ-Sky CRM עוברות בשירות העסקי של Meta ומחויבות לפי [המחירים](/pricing).

## חשוב לזכור

פותחים את האפליקציה בטלפון לפחות פעם בשבועיים. כשהטלפון הראשי לא פעיל בערך 14 יום, החיבור מתנתק וצריך לחבר שוב.
`,
      },
      en: {
        title: 'Keep using the phone app alongside Sky CRM',
        description: 'What stays the same, what changes in the app, and one thing not to forget.',
        body: `
A number that is active in the WhatsApp Business app can also work in Sky CRM. What you send from the phone appears here, and what you send from here appears on the phone.

## Before you connect

Update the app to the latest version. Meta requires version 2.24.17 or later.

## What changes in the app

| What | After connecting |
|---|---|
| Regular chats | Keep working, and appear in both places |
| Broadcast lists | Become read-only. Send broadcasts from Sky CRM |
| Disappearing messages, view once and live location | Turned off in one-to-one chats |
| Groups | Stay in the app only and do not appear here |
| Linked devices, such as WhatsApp Web | Are unlinked when you connect. You can link them again, except the Windows app and Wear OS watches |

## History

While connecting, Meta asks whether to bring your earlier chats. If you agree, up to the last 180 days can move over. Photos and files move only from the last 14 days. It can take a while.

## What costs money

Messages you write in the phone app stay free. Messages sent from Sky CRM go through Meta’s business platform and are charged according to our [pricing](/en/pricing).

## Do not forget

Open the app on the phone at least once every two weeks. When the main phone is inactive for about 14 days, the connection ends and you have to connect again.
`,
      },
    },
    sources: [
      ['Meta: Onboarding WhatsApp Business app users', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users'],
    ],
  },
  {
    slug: 'invite-your-team',
    updated,
    text: {
      he: {
        title: 'איך מזמינים את הצוות ומחלקים תפקידים',
        description: 'קישור הזמנה, ארבעת התפקידים, ואיך מחלקים את השיחות בין הנציגים.',
        body: `
כל אדם נכנס עם המשתמש שלו, וכולם עונים מאותו מספר. כך רואים מי ענה ומי מטפל.

## הזמנה

1. נכנסים ל**הגדרות**, ואז ל**חברי צוות**.
2. בוחרים תפקיד ולכמה זמן הקישור יהיה בתוקף.
3. מעתיקים את הקישור או שולחים אותו ב-WhatsApp. הוא מוצג פעם אחת בלבד, ועובד לאדם אחד.

מי שפותח את הקישור נרשם או נכנס, ומצטרף לעסק.

## התפקידים

| תפקיד | מה אפשר לעשות |
|---|---|
| בעלים | הכל, כולל תשלום והעברת הבעלות |
| מנהל | ניהול הצוות, החיבור ל-WhatsApp וכל ההגדרות |
| נציג | שיחות, אנשי קשר, עסקאות ודיוורים. בלי הגדרות |
| צופה | קריאה בלבד |

## איך מחלקים שיחות

- **ידנית.** בתוך שיחה בוחרים נציג. הוא מקבל התראה.
- **לבד.** אוטומציה יכולה לשייך כל פנייה חדשה, או רק כזו שמכילה מילה מסוימת.
- **לפי מה שפתוח.** במסך השיחות מסננים לשיחות בלי נציג, וכל אחד לוקח את הבאה בתור.

מספר אנשי הצוות תלוי במסלול: 2, 5 או 15. גם הזמנה פתוחה תופסת מקום עד שמבטלים אותה.
`,
      },
      en: {
        title: 'How to invite your team and choose roles',
        description: 'The invite link, the four roles, and how to divide conversations between agents.',
        body: `
Everyone signs in with their own user, and everyone answers from the same number. You can see who answered and who is handling what.

## Inviting

1. Open **Settings**, then **Team members**.
2. Choose a role and how long the link stays valid.
3. Copy the link or send it on WhatsApp. It is shown only once and works for one person.

Whoever opens the link signs up or signs in, and joins the business.

## Roles

| Role | What they can do |
|---|---|
| Owner | Everything, including payment and handing over ownership |
| Admin | Manage the team, the WhatsApp connection and all settings |
| Agent | Conversations, contacts, deals and broadcasts. No settings |
| Viewer | Read only |

## Dividing conversations

- **By hand.** Choose an agent inside a conversation. They get a notification.
- **By itself.** An automation can assign every new enquiry, or only those with a certain word.
- **By what is open.** Filter the inbox to conversations with no agent, and everyone takes the next one.

The number of team members depends on the plan: 2, 5 or 15. An open invitation also takes a place until you revoke it.
`,
      },
    },
  },
  {
    slug: 'message-templates',
    updated,
    text: {
      he: {
        title: 'איך כותבים תבנית ש-Meta מאשרת',
        description: 'מתי צריך תבנית, איזה סוג לבחור, ומה גורם לדחייה.',
        body: `
כשלקוח לא כתב לך ב-24 השעות האחרונות, WhatsApp מאפשר לשלוח לו רק תבנית: הודעה ש-Meta אישרה מראש. גם דיוור נשלח תמיד כתבנית.

## איזה סוג לבחור

| סוג | למה | דוגמה |
|---|---|---|
| שיווק | מבצעים, חדשות, הזמנה לחזור | ״הקולקציה החדשה הגיעה״ |
| שירות | עדכון על משהו שהלקוח כבר עשה | ״ההזמנה שלך יצאה למשלוח״ |
| אימות | קוד חד-פעמי לכניסה | ״הקוד שלך הוא 123456״ |

אם ההודעה מעורבת, למשל עדכון משלוח עם קופון, זו תבנית שיווק. Meta יכולה לשנות את הסוג בעצמה, והמחיר משתנה בהתאם.

## כותבים ושולחים לאישור

1. נכנסים ל**הגדרות**, ואז ל**תבניות**, ולוחצים על **תבנית חדשה**.
2. בוחרים סוג ושפה, וכותבים את הטקסט.
3. מוסיפים משתנים במקום פרטים אישיים: \`{{1}}\` לשם, \`{{2}}\` לתאריך.
4. ממלאים דוגמה לכל משתנה. בלי דוגמאות Meta מתקשה לאשר.
5. שולחים. ברוב המקרים יש תשובה מהר, ולפעמים זה לוקח עד יממה.

## למה תבנית נדחית

- הטקסט מתחיל או נגמר במשתנה.
- המשתנים צמודים, או שרוב ההודעה היא משתנים.
- לא ברור מי שולח ולמה.
- מבקשים מידע רגיש, כמו מספר כרטיס אשראי מלא.
- המוצר אסור לפי המדיניות של WhatsApp.

מתקנים ושולחים שוב מאותו מסך.

## עצה אחת

כותבים כמו שכותבים לאדם אחד. משפט שאומר מי אתם, משפט שאומר מה רוצים, וכפתור אחד ברור. בהודעת שיווק מוסיפים דרך פשוטה להפסיק לקבל הודעות.
`,
      },
      en: {
        title: 'How to write a template that Meta approves',
        description: 'When you need a template, which type to choose, and what gets one rejected.',
        body: `
When a customer has not written to you in the last 24 hours, WhatsApp lets you send only a template: a message that Meta approved in advance. Broadcasts are always templates.

## Which type to choose

| Type | For | Example |
|---|---|---|
| Marketing | Offers, news, an invitation to come back | “The new collection is here” |
| Utility | An update about something the customer already did | “Your order is on its way” |
| Authentication | A one-time sign-in code | “Your code is 123456” |

If a message mixes the two, such as a delivery update with a coupon, it is a marketing template. Meta can change the type by itself, and the price changes with it.

## Write it and submit it

1. Open **Settings**, then **Templates**, and choose **New Template**.
2. Choose the type and language, and write the text.
3. Use variables instead of personal details: \`{{1}}\` for a name, \`{{2}}\` for a date.
4. Fill in an example for every variable. Without examples, approval is harder.
5. Submit. Most answers come quickly, and sometimes it takes up to a day.

## Why templates are rejected

- The text starts or ends with a variable.
- Variables stand next to each other, or make up most of the message.
- It is not clear who is writing and why.
- It asks for sensitive details, such as a full card number.
- The product is not allowed by WhatsApp’s policy.

Fix it and submit again from the same screen.

## One piece of advice

Write as if to one person. One sentence on who you are, one on what you want, and one clear button. In a marketing message, add an easy way to stop receiving them.
`,
      },
    },
    sources: [['WhatsApp Business Messaging Policy', 'https://whatsappbusiness.com/policy/']],
  },
  {
    slug: 'first-broadcast',
    updated,
    text: {
      he: {
        title: 'הדיוור הראשון, צעד אחר צעד',
        description: 'למי מותר לשלוח, איך בוחרים קהל, כמה זה יעלה ואיך קוראים את התוצאות.',
        body: `
דיוור הוא תבנית אחת שנשלחת לכמה אנשים, לכל אחד בשיחה פרטית.

## קודם כל: הסכמה

שולחים רק למי שהסכים לקבל ממך הודעות. מוסיפים תגית, למשל ״אישר דיוור״, למי שהסכים, ושולחים רק אליה.

מי שעונה ״הסר״ או ״STOP״, או מפסיק את הדיוור דרך WhatsApp, מסומן לבד ולא מקבל יותר תבניות שיווקיות. אפשר גם לסמן בעצמך, בכרטיס של איש הקשר. כדאי לכתוב בשורה התחתונה של כל תבנית שיווקית איך מסירים. יש לנו [מאמר על הסכמה](/blog/whatsapp-consent).

## שליחה

1. נכנסים ל**דיוור** ולוחצים על **דיוור חדש**.
2. **תבנית.** בוחרים תבנית מאושרת.
3. **קהל.** לפי תגיות, לפי שדה, כולם, או קובץ CSV. אפשר גם להוציא מהרשימה מי שיש לו תגית מסוימת.
4. **התאמה אישית.** קובעים מה ייכנס לכל משתנה, למשל השם של איש הקשר.
5. **שליחה.** רואים את המחיר המשוער, שלנו ושל Meta, ושולחים עכשיו או בשעה שבוחרים.

## כמה לשלוח בפעם הראשונה

Meta מגבילה לכמה אנשים שונים אפשר לפנות ביממה, והמגבלה עולה ככל שהמספר נשאר באיכות טובה. מתחילים בקבוצה קטנה של לקוחות שמכירים אותך, ורק אחר כך מרחיבים.

## איך קוראים את התוצאות

- **נמסרו.** הגיעו לטלפון. רק עליהן משלמים.
- **נקראו.** חלק מהאנשים מכבים את אישורי הקריאה, ולכן המספר האמיתי גבוה יותר.
- **ענו.** המדד החשוב. התשובות מחכות במסך **שיחות**.
- **נכשלו.** ליד כל נמען כתובה הסיבה: מספר שגוי, אדם שחסם, או הגבלה של Meta.

אם היתרה נגמרת באמצע, הדיוור עוצר וממשיך מאותו מקום אחרי שמוסיפים לה.
`,
      },
      en: {
        title: 'Your first broadcast, step by step',
        description: 'Who you may write to, choosing the audience, what it costs and how to read the results.',
        body: `
A broadcast is one template sent to many people, each in a private chat.

## First: consent

Send only to people who agreed to hear from you. Give them a tag, such as “agreed to messages”, and send only to that tag.

Anyone who answers “STOP”, or stops marketing messages in WhatsApp, is marked automatically and gets no more marketing templates. You can also mark someone yourself on their contact card. Say in the footer of every marketing template how to opt out. We have [an article about consent](/en/blog/whatsapp-consent).

## Sending

1. Open **Broadcasts** and choose **New Broadcast**.
2. **Template.** Choose an approved template.
3. **Audience.** By tags, by a field, everyone, or a CSV file. You can also leave out people with a certain tag.
4. **Personalize.** Decide what goes into each variable, such as the contact’s name.
5. **Send.** See the estimated price, ours and Meta’s, and send now or at a time you choose.

## How many to send the first time

Meta limits how many different people you can write to in a day, and the limit grows while your number keeps a good quality rating. Start with a small group of customers who know you, then widen it.

## How to read the results

- **Delivered.** Reached the phone. You pay only for these.
- **Read.** Some people turn off read receipts, so the real number is higher.
- **Replied.** The number that matters. The answers are waiting in the **Inbox**.
- **Failed.** Next to each person you see why: a wrong number, someone who blocked you, or a limit from Meta.

If the balance runs out midway, the broadcast stops and carries on from the same place once you add to it.
`,
      },
    },
    sources: [
      ['Meta: Getting opt-in', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/getting-opt-in'],
      ['Meta: Pricing', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing'],
    ],
  },
  {
    slug: 'first-automation',
    updated,
    text: {
      he: {
        title: 'האוטומציה הראשונה: תשובה מיידית לפנייה חדשה',
        description: 'בונים כלל אחד שעונה, מסמן ומעביר לנציג, ויודעים מתי להשתמש בתסריט במקום.',
        body: `
אוטומציה היא כלל: כשמשהו קורה, המערכת עושה משהו. נבנה אחת שעונה ללקוח חדש ומעבירה אותו לנציג.

## בונים

1. נכנסים ל**אוטומציות**. אפשר להתחיל מאחת התבניות המוכנות, או ללחוץ על **יצירת אוטומציה**.
2. **מתי.** בוחרים הודעה ראשונה של איש קשר.
3. **מה קורה.** מוסיפים צעד של שליחת הודעה: ״היי, קיבלנו את ההודעה. נחזור אליך היום עד 18:00.״
4. מוסיפים צעד של תגית, למשל ״ליד חדש״.
5. מוסיפים צעד של שיוך לנציג.
6. שומרים ומפעילים.

## בודקים

כותבים למספר של העסק מטלפון שעוד לא כתב אליו. אחר כך פותחים את **יומן ההפעלות** של האוטומציה ורואים מה קרה בכל צעד.

## עוד רעיונות

- מי שכותב ״מחיר״ מקבל את המחירון ותגית.
- יומיים אחרי תגית ״הצעת מחיר״, נשלחת תזכורת. אם עברו 24 שעות מההודעה האחרונה של הלקוח, היא צריכה להיות תבנית.
- מי שכותב בלילה מקבל תשובה עם שעות הפעילות.

## אוטומציה או תסריט?

אוטומציה מתאימה לפעולות שרצות ברקע. כשרוצים שהלקוח יבחר בכפתורים ויגיע לתשובה, למשל ״1. שעות פתיחה, 2. קביעת תור״, בונים **תסריט**. תסריטים כלולים במסלולים Pro ו-Business.

> Meta דורשת שתמיד תהיה ללקוח דרך להגיע לאדם. מוסיפים כפתור ״לדבר עם נציג״ או צעד של העברה לנציג.
`,
      },
      en: {
        title: 'Your first automation: an instant answer to a new enquiry',
        description: 'Build one rule that answers, tags and assigns, and learn when a flow fits better.',
        body: `
An automation is a rule: when something happens, the system does something. We will build one that answers a new customer and passes them to an agent.

## Build it

1. Open **Automations**. Start from one of the ready templates, or choose **Create Automation**.
2. **When.** Choose a contact’s first message.
3. **What happens.** Add a step that sends a message: “Hi, we got your message. We will get back to you today by 6 pm.”
4. Add a step that adds a tag, such as “new lead”.
5. Add a step that assigns an agent.
6. Save and activate.

## Check it

Write to the business number from a phone that has never written to it. Then open the automation’s **logs** and see what happened at each step.

## More ideas

- Whoever writes “price” gets the price list and a tag.
- Two days after the tag “quote sent”, a reminder goes out. If more than 24 hours have passed since the customer’s last message, it has to be a template.
- Whoever writes at night gets an answer with your opening hours.

## Automation or flow?

Automations suit actions that run in the background. When you want the customer to choose buttons and reach an answer, such as “1. Opening hours, 2. Book a time”, build a **flow**. Flows are part of the Pro and Business plans.

> Meta requires that a customer can always reach a person. Add a “Talk to someone” button or a step that hands over to an agent.
`,
      },
    },
    sources: [['WhatsApp Business Messaging Policy', 'https://whatsappbusiness.com/policy/']],
  },
  {
    slug: 'ai-agent',
    updated,
    text: {
      he: {
        title: 'מפעילים סוכן AI בלי הפתעות',
        description: 'חיבור המפתח, כתיבת ההנחיות, ניסיון לפני שהוא עונה ללקוחות, והעברה לאדם.',
        body: `
הסוכן עונה ללקוחות מתוך המידע שנותנים לו. ככל שהמידע ברור יותר, התשובות טובות יותר. הוא כלול במסלולים Pro ו-Business.

## מפתח

הסוכן עובד עם מפתח API של העסק אצל OpenAI, ‏Anthropic או ספק תואם. פותחים חשבון אצל הספק, יוצרים מפתח ומגדירים אצלו תקרת הוצאה חודשית. השימוש במודל משולם ישירות לו.

נכנסים ל**סוכן AI**, ואז ל**הגדרה**, בוחרים ספק ומודל, מדביקים את המפתח ולוחצים על **בדיקת המפתח**. המפתח נשמר מוצפן ולא מוצג שוב.

## מה לכתוב לו

1. **מי אתם.** משפט אחד על העסק ועל הסגנון.
2. **מה מותר לענות.** שעות, כתובת, משלוחים, החזרות.
3. **מה אסור.** למשל: לא להבטיח מועד, לא לתת הנחה, לא לייעץ בנושא רפואי.
4. **מתי להעביר לנציג.** תלונה, ביטול, או כל שאלה שאין עליה מידע.

למאגר הידע מוסיפים את מה שלקוחות באמת שואלים. קצר ומדויק עדיף על מסמך ארוך.

## מנסים קודם

בלשונית **ניסיון** כותבים לו כאילו אתם הלקוח. מנסים גם שאלות קשות: מחיר שלא כתבת, בקשה להנחה, לקוח כועס. מתקנים את ההנחיות עד שהתשובות נכונות.

## שתי דרכים לעבוד

- **טיוטה.** הסוכן כותב, ונציג קורא ושולח. כך כדאי להתחיל.
- **מענה אוטומטי.** הסוכן עונה לבד כשאין נציג משויך ואין תסריט שמטפל. קובעים אחרי כמה תשובות הוא עוצר ומעביר לאדם.

## מה חשוב לדעת

AI יכול לטעות. קוראים מדי פעם את השיחות שלו, ולא נותנים לו לאשר דברים שעולים כסף. הטקסט של השיחה נשלח לספק שבחרת כדי לכתוב תשובה, ולכן כדאי לציין זאת במדיניות הפרטיות של העסק.
`,
      },
      en: {
        title: 'Turn on an AI agent without surprises',
        description: 'Connect the key, write the instructions, test before it answers customers, and hand over to a person.',
        body: `
The agent answers customers from the information you give it. The clearer the information, the better the answers. It is part of the Pro and Business plans.

## The key

The agent works with your own API key from OpenAI, Anthropic or a compatible provider. Open an account with the provider, create a key and set a monthly spending limit there. You pay the provider directly for the model.

Open **AI Agents**, then **Setup**, choose a provider and a model, paste the key and choose **Test key**. The key is stored encrypted and is never shown again.

## What to tell it

1. **Who you are.** One sentence about the business and its tone.
2. **What it may answer.** Opening hours, address, delivery, returns.
3. **What it may not.** For example: never promise a date, never give a discount, no medical advice.
4. **When to hand over.** A complaint, a cancellation, or any question it has no information about.

Put into the knowledge base what customers really ask. Short and exact beats a long document.

## Test first

In the **Playground**, write to it as if you were a customer. Try hard questions too: a price you did not write, a request for a discount, an angry customer. Correct the instructions until the answers are right.

## Two ways to work

- **Drafts.** The agent writes, and a person reads and sends. Start here.
- **Automatic answers.** The agent answers alone when no agent is assigned and no flow is handling the chat. You decide after how many answers it stops and passes to a person.

## Good to know

AI can be wrong. Read its conversations now and then, and do not let it approve things that cost money. The text of the conversation is sent to the provider you chose in order to write an answer, so mention that in your own privacy policy.
`,
      },
    },
  },
  {
    slug: 'plan-and-balance',
    updated,
    text: {
      he: {
        title: 'מסלול, יתרה וחיוב של Meta: מי גובה מה',
        description: 'שלושה תשלומים נפרדים, איך היתרה עובדת, ואיך מבטלים.',
        body: `
יש שלושה דברים שמשלמים עליהם, וכל אחד יורד ממקום אחר.

| מה | למי | איך |
|---|---|---|
| המסלול החודשי | Sky CRM | כרטיס אשראי, פעם בחודש |
| עמלה על הודעה שנמסרה | Sky CRM | מהיתרה שטוענים מראש |
| המחיר של Meta על ההודעה | Meta | מהכרטיס שנתת ל-Meta |

## היתרה

היתרה נמצאת ב**הגדרות**, תחת **מסלול ויתרה**. מוסיפים לה 10, 25, 50 או 100 דולר. כשהודעה יוצאת, העמלה שלה נשמרת בצד. אם היא נמסרה, העמלה יורדת. אם לא, הסכום חוזר ליתרה.

כדי לא להיעצר באמצע יום עבודה אפשר להפעיל **הוספה אוטומטית**. קובעים סכום ומתי להוסיף, ומכבים בכל רגע.

## הכרטיס ב-Meta

בלי אמצעי תשלום אצל Meta, היא עוצרת דיוורים. מוסיפים אותו בניהול WhatsApp של Meta. יש קישור אליו במסך החיבור.

## מעבר בין מסלולים

- **למעלה.** המסלול משתנה מיד, ומשלמים רק את ההפרש על יתרת החודש.
- **למטה.** המסלול משתנה מיד, ומה ששולם ולא נוצל מקוזז מהחיוב הבא. אם יש יותר אנשי צוות או אנשי קשר ממה שהמסלול כולל, צריך קודם להסיר.

## ביטול

באותו מסך לוחצים על **ביטול המסלול**. הכל עובד עד סוף החודש ששולם. אחר כך אפשר להמשיך לקרוא, והודעות מלקוחות ממשיכות להישמר, אבל אי אפשר לשלוח.
`,
      },
      en: {
        title: 'Plan, balance and Meta’s charges: who bills what',
        description: 'Three separate payments, how the balance works, and how to cancel.',
        body: `
You pay for three things, and each one is charged in a different place.

| What | To whom | How |
|---|---|---|
| The monthly plan | Sky CRM | Card, once a month |
| The fee for a delivered message | Sky CRM | From the balance you load in advance |
| Meta’s price for the message | Meta | From the card you gave Meta |

## The balance

The balance is in **Settings**, under **Plan and balance**. Add 10, 25, 50 or 100 dollars. When a message goes out, its fee is set aside. If it is delivered, the fee is taken. If not, it returns to the balance.

To avoid stopping in the middle of a working day, turn on **Automatic top-up**. You choose the amount and when to add it, and can turn it off at any time.

## The card at Meta

Without a payment method at Meta, Meta stops broadcasts. Add one in Meta’s WhatsApp Manager. The connection screen has a link to it.

## Changing plans

- **Up.** The plan changes at once and you pay only the difference for the rest of the month.
- **Down.** The plan changes at once, and what you paid and did not use comes off the next bill. If you have more team members or contacts than the plan includes, remove some first.

## Cancelling

On the same screen, choose **Cancel plan**. Everything works until the end of the month you paid for. After that you can still read, and messages from customers are still saved, but nothing can be sent.
`,
      },
    },
    sources: [['Meta: Pricing', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing']],
  },
];
