import type { Article } from '../types';

export const SAFE_BROADCAST: Article = {
  slug: 'whatsapp-broadcast-without-blocking',
  updated: '2027-01-02',
  cover: 'broadcast',
  text: {
    he: {
      title: 'דיוור ב-WhatsApp בלי להיחסם',
      description: 'למה מספרים נחסמים, איך Meta מודדת איכות, כמה אפשר לשלוח ביום, ותוכנית של ארבעה שבועות לדיוור בטוח.',
      body: `
כדי לשלוח דיוור ב-WhatsApp בלי להיחסם צריך שלושה דברים: לשלוח רק למי שהסכים, דרך החיבור הרשמי של Meta, ולהתחיל בקבוצה קטנה שמכירה אותך. מספרים לא נחסמים בגלל כמות. הם נחסמים כי אנשים לחצו ״חסימה״ או ״דיווח״.

כל השאר במאמר הזה הוא איך גורמים לאנשים לא ללחוץ.

## למה מספר נחסם

Meta לא קוראת את ההודעות כדי להחליט. היא מסתכלת על מה שהנמענים עושים: כמה חסמו, כמה דיווחו, וכמה בכלל קראו. לפי זה כל תבנית מקבלת [דירוג איכות](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview): גבוה, בינוני או נמוך.

מה קורה לתבנית שיורדת לאיכות נמוכה, לפי [התיעוד של Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-pausing/):

| פעם | מה קורה לתבנית |
|---|---|
| ראשונה | מושהית ל-3 שעות |
| שנייה | מושהית ל-6 שעות |
| שלישית | מושבתת |

זו אזהרה, וכדאי להתייחס אליה כך. מי ששולח שוב את אותו טקסט לאותם אנשים אחרי ההשהיה יגיע לשורה השלישית.

### הדרך המהירה ביותר להיחסם

תוכנות שמתחברות כמו WhatsApp Web ושולחות לכולם. הן זולות כי אין תבניות, אין אישור ואין תשלום ל-Meta. הן גם מנוגדות לכללים, והמספר שנחסם הוא המספר של העסק, לא של התוכנה. כשבוחרים מערכת, [זו השאלה הראשונה לשאול](/blog/whatsapp-crm-guide).

## כמה אפשר לשלוח

Meta מגבילה לכמה אנשים שונים אפשר לפנות ב-24 שעות, כשהם לא כתבו לך קודם. [הרמות](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits) הן:

| רמה | אנשים ב-24 שעות | איך מגיעים |
|---|---|---|
| התחלה | 250 | כל עסק חדש |
| שנייה | 2,000 | אימות העסק, או 2,000 הודעות שנמסרו ב-30 יום עם תבניות באיכות גבוהה |
| שלישית | 10,000 | עולה לבד, כשהאיכות גבוהה ומנצלים לפחות חצי מהמגבלה |
| רביעית | 100,000 | אותו דבר |
| אחרונה | ללא הגבלה | אותו דבר |

המגבלה היא לכל העסק, ולא לכל מספר. מספר שני לא נותן עוד 250.

**מה זה אומר בפועל:** עסק חדש עם רשימה של 1,500 איש לא יכול לשלוח לכולם ביום הראשון. זה לא תקלה. מאמתים את העסק ב-Meta מוקדם, ובינתיים מחלקים את הרשימה לקבוצות.

### יש גם מגבלה על הצד השני

כל אדם יכול לקבל רק מספר מוגבל של הודעות שיווק מכל העסקים יחד. אם הוא הגיע למגבלה, ההודעה שלך לא תימסר, גם אם עשית הכול נכון. Meta [ממליצה לחכות לפחות 24 שעות](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/per-user-limits/) לפני ניסיון נוסף. לא משלמים על הודעה שלא נמסרה, ולא צריך להיבהל ממנה.

## קודם כל: הסכמה

הסכמה היא לא רק חוק. היא ההבדל בין אדם שמזהה אותך לבין אדם שלוחץ על ״דיווח״. Meta דורשת שהאדם יסכים לקבל הודעות מהעסק, ושיהיה ברור מי העסק. בישראל גם חוק התקשורת דורש הסכמה מפורשת לפני פרסומת.

שלושה מקורות טובים להסכמה:

- לקוח שסימן תיבה ריקה בטופס באתר או בקופה.
- לקוח שענה ״כן״ לשאלה בסוף שיחת שירות.
- מי שכתב לך בעצמו וביקש עדכונים.

ושלושה שלא: רשימה שקנית, כרטיסי ביקור מכנס, ואנשים שקנו לפני חמש שנים ולא שמעו ממך מאז. הניסוח המדויק, ומה החוק אומר, נמצאים ב[מאמר על הסכמה](/blog/whatsapp-consent).

> זה מידע כללי ולא ייעוץ משפטי.

## תוכנית של ארבעה שבועות

התוכנית מתאימה לעסק שמעולם לא שלח דיוור, עם כמה מאות לקוחות.

### שבוע 1: מכינים

1. מחברים את המספר ומתחילים אימות עסק ב-Meta.
2. מוסיפים תגית ״אישר דיוור״ לכל מי שיש עליו הסכמה ברורה. מי שלא בטוחים לגביו, לא מתויג.
3. כותבים תבנית אחת ושולחים לאישור. איך כותבים אותה, ב[מדריך על תבניות](/guides/message-templates).

### שבוע 2: 50 אנשים

בוחרים את הלקוחות שקנו בחודשים האחרונים ומכירים אותך בשם. שולחים ביום חול, בשעה שבה העסק פתוח, כדי שיהיה מי שיענה. שום דבר לא מרגיז יותר מדיוור שאף אחד לא עונה לתשובות שלו.

### שבוע 3: קוראים ומתקנים

מסתכלים על שלושה מספרים: כמה ענו, כמה ביקשו הסרה, וכמה נכשלו. אם ביקשו הסרה יותר אנשים ממי שענו, לא מגדילים. משנים את ההצעה או את הקהל, ושולחים שוב ל-50 אחרים.

### שבוע 4: 200 אנשים

אותה הודעה, או גרסה משופרת שלה, לקבוצה גדולה יותר. מכאן מגדילים פי שניים או שלושה בכל פעם, כל עוד האיכות נשארת גבוהה.

אחר כך שומרים על קצב. לרוב העסקים הקטנים מספיקים דיוור אחד או שניים בחודש.

## איך כותבים הודעה שלא חוסמים

הודעה טובה עונה על שלוש שאלות בשתי השורות הראשונות: מי כותב, למה דווקא אליי, ומה רוצים ממני.

**חלש:**

> ״שלום! מבצעים מטורפים השבוע בלבד!!! כנסו עכשיו לאתר שלנו ותיהנו מהנחות ענק על כל המוצרים!״

**טוב:**

> ״היי דנה, כאן נועה מסטודיו אור. צילמנו אתכם באביב שעבר. פתחנו עכשיו תורים לצילומי חורף, ולמי שכבר הצטלם אצלנו יש 15% הנחה עד יום חמישי. לשריין לך? להסרה כותבים ׳הסר׳.״

מה עובד בשנייה:

- שם אמיתי, של אדם ושל עסק.
- סיבה שקשורה לנמענת.
- הצעה אחת, עם תאריך.
- שאלה שקל לענות עליה.
- דרך יציאה.

### על ״הסר״

נראה הגיוני להסתיר אותו. עדיף להפך. מי שלא מוצא איך להסיר את עצמו לוחץ על ״חסימה״, וזה מה שפוגע במספר. מי שכותב ״הסר״ לא פוגע בכלום. ב-Sky CRM מי שכותב ״הסר״ או STOP מסומן לבד, ולא מקבל יותר תבניות שיווק.

## למי לשלוח: קהל קטן עדיף

במקום לחשוב ״למי עוד אפשר לשלוח״, שואלים ״למי זה יעזור״. כמה קבוצות שעובדות:

- **קנו ולא חזרו.** לקוחות מלפני שלושה עד שישה חודשים, עם סיבה לחזור.
- **התעניינו ולא סגרו.** שאלו על מחיר ולא המשיכו. הודעה אחת, לא סדרה.
- **קנו מוצר שיש לו המשך.** מי שקנה מכונת קפה, כשמגיעים פולים חדשים.
- **ביקשו לדעת.** מי שכתב ״תעדכנו אותי כשיחזור למלאי״. זו ההודעה הטובה ביותר שתשלח השנה.

קהל ממוקד גם זול יותר. הודעות שיווק הן [החלק היקר בחשבון](/blog/whatsapp-prices-explained).

## סימני אזהרה, ומה עושים

| סימן | מה הוא אומר | מה עושים |
|---|---|---|
| התבנית ירדה לאיכות בינונית | כמה אנשים דיווחו או לא קראו | עוצרים את הדיוור הבא ובודקים את הקהל |
| התבנית הושהתה | האיכות נמוכה | לא שולחים אותה שוב. כותבים חדשה, לקהל קטן |
| הרבה הודעות נכשלו | מספרים ישנים, או הגבלה של Meta | קוראים את הסיבה ליד כל נמען, ומנקים |
| הרבה בקשות הסרה | ההצעה לא מתאימה לקהל | מצמצמים למי שקנה לאחרונה |
| אף אחד לא עונה | אין שאלה או אין סיבה | משנים את השורה האחרונה |

אם קיבלת אזהרה, הדבר הטוב ביותר הוא לא לשלוח שיווק שבוע או שבועיים, ולהמשיך לענות ללקוחות כרגיל.

## שאלות נפוצות

### אפשר לשלוח דיוור מהאפליקציה הרגילה?

יש באפליקציה העסקית רשימות תפוצה. הן מתאימות לקבוצה קטנה של אנשים ששמרו את המספר שלך. מי שלא שמר אותו לא יקבל את ההודעה.

### באיזו שעה כדאי לשלוח?

כשיש אצלך מי שיענה בשעה הקרובה. מעבר לזה, בודקים על הלקוחות שלך: שולחים לחצי בבוקר ולחצי אחר הצהריים, ומשווים תשובות. נמנעים משבת, מחגים ומשעות הלילה.

### כמה פעמים בחודש מותר?

Meta לא קובעת מספר לעסק. הלקוחות קובעים. אם בקשות ההסרה עולות מדיוור לדיוור, הקצב גבוה מדי.

### אפשר לשלוח לרשימה שקניתי?

לא. אין לאנשים האלה הסכמה לקבל ממך הודעות, והם הראשונים שידווחו.

### המספר שלי כבר נחסם. מה עושים?

נכנסים לניהול WhatsApp של Meta, קוראים את הסיבה ומבקשים בדיקה. בינתיים לא פותחים מספר חדש כדי לשלוח את אותו הדיוור, כי גם הוא ייחסם.

## לסיכום

דיוור בטוח הוא דיוור שהנמען שמח לקבל. שולחים למי שהסכים, מתחילים ב-50, כותבים כמו אדם, ונותנים דרך יציאה. את ההודעה הראשונה בונים יחד איתך ב[מדריך לדיוור הראשון](/guides/first-broadcast).
`,
    },
    en: {
      title: 'WhatsApp broadcasts without getting blocked',
      description: 'Why numbers get blocked, how Meta measures quality, how many people you can write to each day, and a four-week plan for safe broadcasts.',
      body: `
To send WhatsApp broadcasts without getting blocked you need three things: send only to people who agreed, go through Meta’s official connection, and begin with a small group that knows you. Numbers are not blocked because of volume. They are blocked because people pressed “block” or “report”.

The rest of this article is about how to give people no reason to press.

## Why a number gets blocked

Meta does not read your messages to decide. It looks at what recipients do: how many blocked, how many reported, and how many read at all. From that each template gets [a quality rating](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview): high, medium or low.

This is what happens to a template that falls to low quality, according to [Meta’s documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-pausing/):

| Time | What happens to the template |
|---|---|
| First | Paused for 3 hours |
| Second | Paused for 6 hours |
| Third | Disabled |

It is a warning, and worth treating as one. Anyone who sends the same text to the same people after the pause will reach the third line.

### The fastest way to get blocked

Software that connects like WhatsApp Web and sends to everyone. It is cheap because there are no templates, no approval and no payment to Meta. It is also against the rules, and the number that gets blocked belongs to the business, not to the software. When you choose a system, [this is the first question to ask](/en/blog/whatsapp-crm-guide).

## How many people you can write to

Meta limits how many different people you can contact in 24 hours when they have not written to you first. [The levels](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits) are:

| Level | People in 24 hours | How you get there |
|---|---|---|
| Start | 250 | Every new business |
| Second | 2,000 | Verify the business, or 2,000 messages delivered in 30 days with high-quality templates |
| Third | 10,000 | Rises by itself, when quality is high and you use at least half the limit |
| Fourth | 100,000 | The same |
| Last | Unlimited | The same |

The limit belongs to the whole business, not to each number. A second number does not give you another 250.

**What it means in practice:** a new business with a list of 1,500 people cannot write to all of them on the first day. That is not a fault. Verify the business with Meta early, and in the meantime split the list into groups.

### There is a limit on the other side too

Each person can get only a limited number of marketing messages from all businesses together. If they have reached it, your message will not be delivered, even if you did everything right. Meta [recommends waiting at least 24 hours](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/per-user-limits/) before another attempt. You do not pay for a message that was not delivered, and there is no need to worry about it.

## Consent comes first

Consent is more than a law. It is the difference between a person who recognises you and a person who presses “report”. Meta requires that people agreed to get messages from the business, and that it was clear which business. Many countries have laws that require it too.

Three good sources of consent:

- A customer who ticked an empty box in a form on your site or at the till.
- A customer who answered “yes” to a question at the end of a service chat.
- Someone who wrote to you and asked for updates.

And three that are not: a list you bought, business cards from a conference, and people who bought five years ago and have not heard from you since. The exact wording, and what the law in Israel says, are in [the article about consent](/en/blog/whatsapp-consent).

> This is general information, not legal advice.

## A four-week plan

The plan suits a business that has never sent a broadcast and has a few hundred customers.

### Week 1: prepare

1. Connect the number and start business verification with Meta.
2. Add a tag such as “agreed to messages” to everyone whose consent is clear. If you are not sure about someone, do not tag them.
3. Write one template and send it for approval. How to write it is in [the guide to templates](/en/guides/message-templates).

### Week 2: 50 people

Choose customers who bought in recent months and know you by name. Send on a working day, at an hour when the business is open, so that someone is there to answer. Nothing annoys people more than a broadcast whose replies nobody reads.

### Week 3: read and fix

Look at three numbers: how many answered, how many asked to stop, and how many failed. If more people asked to stop than answered, do not grow. Change the offer or the audience, and send to 50 other people.

### Week 4: 200 people

The same message, or an improved version, to a larger group. From here grow two or three times at each step, as long as the quality stays high.

After that, keep a rhythm. One or two broadcasts a month are enough for most small businesses.

## How to write a message people do not block

A good message answers three questions in its first two lines: who is writing, why to me, and what do they want.

**Weak:**

> “Hello! Crazy deals this week only!!! Visit our site now and enjoy huge discounts on all products!”

**Good:**

> “Hi Dana, this is Noa from Studio Or. We photographed your family last spring. Winter sessions are open now, and anyone who has been with us before gets 15% off until Thursday. Shall I save you a slot? To stop these messages, answer STOP.”

What works in the second one:

- A real name, of a person and of a business.
- A reason that has to do with the recipient.
- One offer, with a date.
- A question that is easy to answer.
- A way out.

### About “stop”

Hiding it seems sensible. The opposite is better. People who cannot find how to unsubscribe press “block”, and that is what hurts the number. Someone who writes “stop” hurts nothing. In Sky CRM anyone who writes STOP is marked automatically and gets no more marketing templates.

## Who to send to: a small audience is better

Instead of “who else can I send this to”, ask “who will this help”. A few groups that work:

- **Bought and did not return.** Customers from three to six months ago, with a reason to come back.
- **Asked and did not buy.** They asked about a price and went quiet. One message, not a series.
- **Bought something that has a sequel.** People who bought a coffee machine, when new beans arrive.
- **Asked to be told.** People who wrote “let me know when it is back in stock”. This is the best message you will send all year.

A focused audience is also cheaper. Marketing messages are [the expensive part of the bill](/en/blog/whatsapp-prices-explained).

## Warning signs, and what to do

| Sign | What it means | What to do |
|---|---|---|
| The template fell to medium quality | Some people reported it or did not read it | Stop the next broadcast and check the audience |
| The template was paused | Quality is low | Do not send it again. Write a new one, for a small audience |
| Many messages failed | Old numbers, or a limit set by Meta | Read the reason next to each recipient, and clean up |
| Many requests to stop | The offer does not suit the audience | Narrow it to people who bought recently |
| Nobody answers | There is no question or no reason | Change the last line |

If you got a warning, the best thing is to send no marketing for a week or two, and go on answering customers as usual.

## Common questions

### Can I send broadcasts from the ordinary app?

The business app has broadcast lists. They suit a small group of people who saved your number. Anyone who did not save it will not get the message.

### What is the best hour to send?

When someone on your side can answer within the next hour. Beyond that, test with your own customers: send to half in the morning and half in the afternoon, and compare the answers. Avoid holidays, days of rest and the night.

### How many times a month is allowed?

Meta does not set a number for a business. Your customers do. If requests to stop rise from one broadcast to the next, you are sending too often.

### Can I send to a list I bought?

No. Those people did not agree to get messages from you, and they will be the first to report.

### My number is already blocked. What now?

Open Meta’s WhatsApp Manager, read the reason and ask for a review. In the meantime do not open a new number to send the same broadcast, because that one will be blocked too.

## In short

A safe broadcast is one the recipient is glad to get. Send to people who agreed, begin with 50, write like a person, and give a way out. [The guide to your first broadcast](/en/guides/first-broadcast) builds the first one together with you.
`,
    },
  },
  sources: [
    ['Meta: Messaging limits', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits'],
    ['Meta: Template pausing', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-pausing/'],
    ['Meta: Per-user marketing template message limits', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/per-user-limits/'],
    ['Meta: Getting opt-in', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/getting-opt-in'],
  ],
};
