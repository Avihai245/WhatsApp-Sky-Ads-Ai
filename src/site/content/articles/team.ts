import type { Article } from '../types';

export const TEAM_NUMBER: Article = {
  slug: 'one-number-many-agents',
  updated: '2027-01-02',
  cover: 'inbox',
  text: {
    he: {
      title: 'כמה נציגים על מספר WhatsApp אחד: כל הדרכים',
      description: 'ארבע דרכים לענות כמה אנשים מאותו מספר WhatsApp, המגבלות של כל אחת, ואיך מחלקים שיחות בלי לענות פעמיים.',
      body: `
כן, כמה אנשים יכולים לענות מאותו מספר WhatsApp. באפליקציית WhatsApp Business אפשר לקשר עד 4 מכשירים לחשבון, ועד 10 במנוי Meta Verified מתאים. מעבר לזה, או כשצריך לדעת מי ענה ומי אחראי, מחברים את המספר למערכת שבה לכל אדם יש משתמש משלו.

הבחירה תלויה פחות במספר האנשים ויותר בשאלה אחת: האם מספיק שכולם **יכולים** לענות, או שצריך גם לדעת **מי עונה**?

## ארבע הדרכים

| הדרך | כמה אנשים | יודעים מי ענה | מחיר |
|---|---|---|---|
| טלפון אחד שעובר מיד ליד | אחד בכל רגע | לא | בחינם |
| מכשירים מקושרים באפליקציה | עד 4 מכשירים | לא | בחינם |
| ריבוי נציגים באפליקציה, עם Meta Verified | עד 10 מכשירים | כן, לפי מכשיר | מנוי חודשי ל-Meta |
| מערכת שמחוברת לשירות העסקי | לפי המסלול | כן, לפי משתמש | מנוי, והודעות בתשלום |

המספרים של 4 ו-10 מכשירים לקוחים מ[עמוד העזרה של WhatsApp](https://faq.whatsapp.com/395911122612120/?cms_platform=android), והם נכונים לתחילת 2027.

### דרך 1: טלפון אחד לכולם

מתחילים כאן כמעט תמיד. זה עובד כשכולם באותו חדר. זה מפסיק לעבוד כשמישהו לוקח את הטלפון הביתה, כשהסוללה נגמרת, או כשהטלפון בכיס של מי שעסוק.

### דרך 2: מכשירים מקושרים

מחשב ועוד כמה טלפונים מתחברים לאותו חשבון. כולם רואים את כל השיחות ויכולים לענות. זו קפיצה גדולה, והיא בחינם.

מה חסר: כל המכשירים נראים אותו דבר. אם שניים פתחו את אותה שיחה, שניהם יענו. ואם הטלפון הראשי לא היה בשימוש יותר מ-14 יום, המכשירים המקושרים מתנתקים.

### דרך 3: ריבוי נציגים באפליקציה

במסלולי Meta Verified לעסקים אפשר לקשר יותר מכשירים, לתת לכל אחד שם, ולשייך שיחה לנציג. רואים איזה מכשיר שלח כל הודעה. הלקוח לא רואה את זה.

זו אפשרות טובה לצוות קטן שרק רוצה להפסיק לענות פעמיים. מספר המכשירים תלוי במסלול. אם מבטלים את המנוי, נשארים מקושרים רק ארבעת המכשירים האחרונים שהיו פעילים. אין שם כרטיס לקוח מלא, עסקאות או הרשאות לפי תפקיד.

### דרך 4: מערכת שמחוברת למספר

המספר מתחבר ל-WhatsApp Business Platform, וכל אדם נכנס עם המייל והסיסמה שלו, מהמחשב או מהטלפון. המערכת יודעת מי ענה, מי אחראי ומה נשאר פתוח.

כאן גם יש הרשאות: מי שעונה ללקוחות לא חייב לראות תשלומים, ומי שעזב מאבד גישה באותו רגע. המחיר הוא מנוי, ותשלום ל-Meta על הודעות שיוצאות מהמערכת.

## איך בוחרים

עונים על השאלות לפי הסדר, ועוצרים ב״כן״ הראשון.

1. רק אדם אחד עונה, ואין תוכנית לשנות את זה? **טלפון אחד.**
2. שניים או שלושה עונים, יושבים יחד, ואין בעיה של תשובות כפולות? **מכשירים מקושרים.**
3. עד עשרה עונים, וכל מה שחסר הוא לדעת מי מטפל? **ריבוי נציגים באפליקציה.**
4. צריך הרשאות, כרטיס לקוח, מעקב אחרי מכירות, דיוור או דוחות? **מערכת.**

אפשר גם לעבור בהדרגה. מספר שפעיל באפליקציה העסקית [יכול להתחבר למערכת](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) ולהמשיך לעבוד בטלפון במקביל. כך בעל העסק ממשיך לענות מהאפליקציה שהוא רגיל אליה, והצוות עובד במערכת. [המדריך על עבודה במקביל](/guides/keep-using-your-phone) מפרט מה משתנה.

## איך מחלקים שיחות בלי לענות פעמיים

הכלי לא פותר את זה לבד. צריך גם כלל. אלה שלוש השיטות שעובדות.

### כל אחד לוקח

נציג שמתפנה מסנן לשיחות בלי אחראי ולוקח את הראשונה. מתאים לצוות של שניים עד חמישה, שכולם יודעים לענות על הכול.

הסיכון: שיחות קשות נשארות בתור, כי כולם בוחרים את הקלות. הפתרון הוא כלל פשוט: לוקחים לפי הסדר, מהישנה לחדשה.

### אחד מחלק

מנהל או נציג תורן משייך כל שיחה חדשה. מתאים כשאנשים מתמחים: מכירות, שירות, חשבונות.

הסיכון: כשהמחלק לא נמצא, הכול עומד. קובעים מראש מי מחליף.

### המערכת מחלקת

כלל אוטומטי משייך לפי מילה בהודעה, לפי כפתור שהלקוח לחץ, או כל פנייה חדשה לאדם מסוים. מתאים כשיש הרבה פניות דומות.

הסיכון: הכלל ממשיך לשייך גם למי שבחופש. בודקים את הכללים בכל פעם שמישהו יוצא.

רוב הצוותים הקטנים מסתדרים עם השיטה הראשונה זמן רב. [במדריך על הזמנת הצוות](/guides/invite-your-team) כתוב איך עושים כל אחת מהן ב-Sky CRM.

## איך מעבירים שיחה בלי לעצבן את הלקוח

אין דבר שמעייף לקוח יותר מלספר הכול פעמיים. לפני שמעבירים:

1. **כותבים הערה פנימית.** שתי שורות: מה הלקוח רוצה, ומה כבר הובטח לו.
2. **אומרים ללקוח.** ״אני מעבירה אותך ליואב, הוא מטפל במשלוחים. הוא כבר רואה את כל מה שכתבת.״
3. **משייכים.** הנציג הבא מקבל התראה.
4. **הנציג הבא פותח במה שידוע.** ״היי דנה, כאן יואב. אני רואה שהחבילה לא הגיעה ביום שלישי. בודק עכשיו.״

הצעד הרביעי הוא החשוב ביותר. הוא מוכיח ללקוח שמישהו קרא.

## דוגמה: חנות עם ארבעה אנשים

בחנות לכלי בית עונים ארבעה: שתי מוכרות, אחראי משלוחים ובעלת החנות. הם התחילו עם ארבעה מכשירים מקושרים. אחרי כמה חודשים שלוש בעיות חזרו שוב ושוב: לקוחות קיבלו שני מחירים שונים, שאלות על משלוחים חיכו כי כל אחת חשבה שהאחראי ענה, ואף אחד לא ידע כמה פניות מגיעות.

כך הם מסודרים עכשיו:

- **שתי המוכרות** הן נציגות. הן לוקחות פניות חדשות לפי הסדר.
- **אחראי המשלוחים** מקבל לבד כל שיחה עם המילה ״משלוח״ או ״הזמנה״.
- **בעלת החנות** היא הבעלים של החשבון. היא עונה מהטלפון בערב, ובבוקר מסתכלת על שיחות שעוד מחכות.

זו דוגמה שהמצאנו כדי להראות איך החלקים מתחברים, ולא לקוח אמיתי. הבעיות בה מוכרות לכל צוות שגדל.

## כמה זה עולה

במכשירים מקושרים לא משלמים כלום. ב-Meta Verified משלמים ל-Meta מנוי חודשי, והמחיר מופיע באפליקציה לפני שמצטרפים.

במערכת משלמים מנוי ועל הודעות. בודקים אם המנוי הוא לכל משתמש או לכל הצוות, כי זה ההבדל הגדול. אצלנו המחיר הוא לכל הצוות: עד 2 אנשים ב-4.90 דולר, עד 5 ב-9.90 ועד 15 ב-19.90. שאר הפרטים ב[עמוד המחירים](/pricing).

גם תשובות עולות כסף כשהן יוצאות מהמערכת. Meta נותנת לכל מספר 1,000 תשובות בחודש בלי תשלום, ואחריהן גובה על כל אחת. [המאמר על המחירים](/blog/whatsapp-prices-explained) מסביר איך מחשבים.

## טעויות נפוצות

- **סיסמה משותפת.** כל הצוות נכנס עם אותו משתמש. אי אפשר לדעת מי ענה, וכשמישהו עוזב צריך להחליף לכולם.
- **מספר נפרד לכל נציג.** הלקוחות שומרים את המספר של דנה, ודנה עוזבת. השיחות והקשר הולכים איתה.
- **כולם מנהלים.** נוח ביום הראשון, ומסוכן ביום שמישהו מוחק תבנית בטעות. נותנים לכל אחד רק מה שהוא צריך.
- **אין שעות.** אם לא ברור מי עונה אחרי שש, כל אחד מניח שמישהו אחר. כותבים את זה, ושמים הודעת היעדרות.
- **סופרים הודעות לכל נציג.** זה מעודד תשובות קצרות וריקות. עדיף למדוד זמן עד תשובה ראשונה ושיחות שנפתרו.

## שאלות נפוצות

### הלקוח רואה מי מהצוות ענה לו?

לא. הוא רואה את שם העסק. אם רוצים שידע, הנציג חותם בשם: ״נועה מסטודיו אור״.

### אפשר לענות בו-זמנית על אותה שיחה?

טכנית כן, בכל אחת מהדרכים. לכן צריך לשייך. ברגע שלשיחה יש אחראי, השאר יודעים לא לגעת.

### מה קורה כשנציג עוזב?

במכשירים מקושרים מנתקים את המכשיר שלו מהטלפון הראשי. במערכת מסירים את המשתמש, והשיחות והלקוחות נשארים בעסק.

### אפשר שנציג יראה רק את השיחות שלו?

בחלק מהמערכות כן. ב-Sky CRM כל נציג רואה את כל השיחות של העסק, כדי שאפשר יהיה להחליף זה את זה, ומסנן לשיחות שלו.

### צריך טלפון פעיל ליד המחשב?

כשמספר מחובר רק למערכת, לא. כשעובדים במקביל עם האפליקציה, פותחים אותה בטלפון הראשי לפחות פעם בשבועיים כדי שהחיבור לא יתנתק.

## לסיכום

עד ארבעה אנשים שיושבים יחד יכולים להסתדר עם מכשירים מקושרים, בחינם. ברגע שחשוב לדעת מי אחראי, עוברים לריבוי נציגים באפליקציה או למערכת. ובכל דרך קובעים כלל אחד ברור: מי שעונה, אחראי. אם רוצים לראות איך זה מרגיש עם הצוות שלך, [אפשר לנסות את Sky CRM 14 יום בחינם](/pricing).
`,
    },
    en: {
      title: 'Several agents on one WhatsApp number: every way to do it',
      description: 'Four ways for several people to answer from one WhatsApp number, the limits of each, and how to share conversations without answering twice.',
      body: `
Yes, several people can answer from the same WhatsApp number. In the WhatsApp Business app you can link up to 4 devices to one account, and up to 10 with a suitable Meta Verified plan. Beyond that, or when you need to know who answered and who is responsible, you connect the number to a system where each person has their own login.

The choice depends less on how many people you have and more on one question: is it enough that everyone **can** answer, or do you also need to know **who does**?

## The four ways

| The way | How many people | You know who answered | Price |
|---|---|---|---|
| One phone passed around | One at a time | No | Free |
| Linked devices in the app | Up to 4 devices | No | Free |
| Multi-agent in the app, with Meta Verified | Up to 10 devices | Yes, by device | A monthly plan paid to Meta |
| A system on the business platform | By plan | Yes, by user | A subscription, and paid messages |

The figures of 4 and 10 devices come from [WhatsApp’s help page](https://faq.whatsapp.com/395911122612120/?cms_platform=android) and are correct for the beginning of 2027.

### Way 1: one phone for everyone

Almost everyone starts here. It works when everybody is in the same room. It stops working when someone takes the phone home, when the battery dies, or when the phone is in the pocket of someone who is busy.

### Way 2: linked devices

A computer and a few more phones connect to the same account. Everyone sees all conversations and can answer. This is a big step, and it is free.

What is missing: all devices look the same. If two people open the same conversation, both will answer. And if the main phone has not been used for more than 14 days, the linked devices are disconnected.

### Way 3: multi-agent in the app

With Meta Verified plans for businesses you can link more devices, name each one, and assign a conversation to an agent. You see which device sent each message. The customer does not.

This is a good option for a small team that only wants to stop answering twice. The number of devices depends on the plan. If you cancel it, only the four devices that were active last stay linked. There is no full customer card, no deals and no permissions by role.

### Way 4: a system connected to the number

The number connects to the WhatsApp Business Platform, and each person signs in with their own email and password, from a computer or a phone. The system knows who answered, who is responsible and what is still open.

It also has permissions: someone who answers customers does not have to see payments, and someone who leaves loses access at that moment. The price is a subscription, and a payment to Meta for messages that go out of the system.

## How to choose

Answer the questions in order, and stop at the first “yes”.

1. Only one person answers, with no plan to change that? **One phone.**
2. Two or three people answer, sit together, and double answers are not a problem? **Linked devices.**
3. Up to ten people answer, and all you miss is knowing who is on it? **Multi-agent in the app.**
4. You need permissions, a customer card, sales tracking, broadcasts or reports? **A system.**

You can also move gradually. A number that is active in the business app [can connect to a system](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) and keep working on the phone alongside it. The owner goes on answering from the app they are used to, and the team works in the system. [The guide to working side by side](/en/guides/keep-using-your-phone) lists what changes.

## How to share conversations without answering twice

The tool does not solve this by itself. You also need a rule. These are the three methods that work.

### Everyone picks

An agent who is free filters to conversations with nobody responsible and takes the first one. It suits a team of two to five in which everyone can answer everything.

The risk: hard conversations stay in the queue, because everyone picks the easy ones. The answer is a simple rule: take them in order, from the oldest to the newest.

### One person hands out

A manager or the agent on duty assigns each new conversation. It suits teams whose people specialise: sales, service, accounts.

The risk: when that person is away, everything stands still. Decide in advance who stands in.

### The system hands out

An automatic rule assigns by a word in the message, by a button the customer pressed, or sends every new enquiry to a certain person. It suits many similar enquiries.

The risk: the rule goes on assigning to someone who is on holiday. Check the rules whenever somebody is away.

Most small teams manage with the first method for a long time. [The guide to inviting your team](/en/guides/invite-your-team) shows how to do each of them in Sky CRM.

## How to hand over without annoying the customer

Nothing tires a customer more than telling everything twice. Before you hand over:

1. **Write an internal note.** Two lines: what the customer wants, and what they were already promised.
2. **Tell the customer.** “I am passing you to Yoav, who handles deliveries. He can already see everything you wrote.”
3. **Assign.** The next agent gets a notification.
4. **The next agent opens with what is known.** “Hi Dana, this is Yoav. I see the parcel did not arrive on Tuesday. I am checking now.”

The fourth step matters most. It proves to the customer that somebody read.

## An example: a shop with four people

In a homeware shop four people answer: two saleswomen, a delivery manager and the owner. They began with four linked devices. After a few months three problems kept coming back: customers were quoted two different prices, questions about deliveries waited because each of them thought the manager had answered, and nobody knew how many enquiries came in.

This is how they are set up now:

- **The two saleswomen** are agents. They take new enquiries in order.
- **The delivery manager** automatically gets every conversation with the word “delivery” or “order”.
- **The owner** owns the account. She answers from her phone in the evening, and in the morning looks at conversations that are still waiting.

We made this example up to show how the parts fit together. It is not a real customer. The problems in it are familiar to any team that grows.

## What it costs

With linked devices you pay nothing. With Meta Verified you pay Meta a monthly plan, and the app shows the price before you join.

With a system you pay a subscription and for messages. Check whether the subscription is per user or for the whole team, because that is the big difference. Ours is for the whole team: up to 2 people for 4.90 dollars, up to 5 for 9.90 and up to 15 for 19.90. The rest is on [the pricing page](/en/pricing).

Replies cost money too when they go out of a system. Meta gives each number 1,000 replies a month without charge, and then charges for each one. [The article about prices](/en/blog/whatsapp-prices-explained) explains how to work it out.

## Common mistakes

- **A shared password.** The whole team signs in as the same user. You cannot tell who answered, and when someone leaves, everybody has to change it.
- **A separate number for each agent.** Customers save Dana’s number, and Dana leaves. The conversations and the relationship go with her.
- **Everyone is a manager.** Convenient on the first day, and dangerous on the day someone deletes a template by mistake. Give each person only what they need.
- **No hours.** If it is not clear who answers after six, everyone assumes someone else does. Write it down, and set an away message.
- **Counting messages per agent.** It encourages short, empty answers. Time until the first answer and conversations solved are better measures.

## Common questions

### Does the customer see who on the team answered?

No. They see the name of the business. If you want them to know, the agent signs with a name: “Noa from Studio Or”.

### Can two people answer the same conversation at once?

Technically yes, in each of these ways. That is why you assign. Once a conversation has someone responsible, the others know not to touch it.

### What happens when an agent leaves?

With linked devices you disconnect their device from the main phone. In a system you remove the user, and the conversations and customers stay with the business.

### Can an agent see only their own conversations?

In some systems, yes. In Sky CRM every agent sees all of the business’s conversations, so that people can stand in for each other, and filters to their own.

### Does a phone have to be on next to the computer?

When the number is connected only to a system, no. When you work alongside the app, open it on the main phone at least once every two weeks so that the connection does not drop.

## In short

Up to four people who sit together can manage with linked devices, for free. Once it matters who is responsible, move to multi-agent in the app or to a system. And whichever way you choose, set one clear rule: whoever answers is responsible. If you want to see how it feels with your team, [you can try Sky CRM free for 14 days](/en/pricing).
`,
    },
  },
  sources: [
    ['WhatsApp: About multi-agent', 'https://faq.whatsapp.com/395911122612120/?cms_platform=android'],
    ['Meta: Pricing', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing'],
    ['Meta: Onboarding WhatsApp Business app users', 'https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users'],
  ],
};
