import { FEE } from './config';
import { group } from './format';
/** Every word people read outside the main screens: lessons, glossary, help and rules. */
export type Quiz = { q: string; options: string[]; right: number; why: string };
export type Doc = { title: string; time?: string; draft?: boolean; body: [string, string][]; quiz?: Quiz };
const fee = `${FEE * 100}%`;

export const INFO: Record<string, Doc> = {
  share: { title: 'What a share is', time: '1 min', body: [
    ['A small piece of a company', 'A company is split into many equal pieces called shares. If you own one, you own a small part of that company.'],
    ['How you can earn', 'If more people want the share, its price goes up and you can sell for more than you paid. Some companies also pay owners part of their profit, called a dividend.'],
    ['What you give up', 'Money in shares is not like money in a savings account. Nobody promises you will get it all back.'],
  ], quiz: { q: 'You buy a share and the price drops. What happened?', options: ['You owe the company money', 'Your share is worth less than you paid', 'The company closed'], right: 1, why: 'The share is worth less for now. You only lock in the loss if you sell at that price.' } },
  dollar: { title: 'How $1 can buy Apple', time: '1 min', body: [
    ['You buy a slice', 'One full share can cost hundreds of dollars. EasyStocks lets you buy part of one, so $1 gets you a small slice.'],
    ['The slice moves like the whole', 'If the share rises 5%, your slice rises 5% too. If it falls 5%, so does yours.'],
    ['Small amounts earn small amounts', 'A 10% rise on $1 is 10 cents. Starting small is a good way to learn. Real growth needs time and regular saving.'],
  ], quiz: { q: 'You own $2 of a share that rises 10%. What is your slice worth, before fees?', options: ['$2.20', '$12', '$2.10'], right: 0, why: '10% of $2 is 20 cents, so $2 becomes $2.20.' } },
  fall: { title: 'Why prices fall', time: '2 min', body: [
    ['Prices follow what people expect', 'Bad results, higher interest rates or worrying news can push a price down in one day, even for a strong company.'],
    ['Falls are normal', 'Even large, successful companies have lost half their value at times. Some recovered after months, some after years, and some never did.'],
    ['Only invest what you can leave', 'Keep money for rent, school fees and emergencies out of shares. Falling prices hurt most when you are forced to sell.'],
  ], quiz: { q: 'Which money should stay out of shares?', options: ["Money you won't need for years", "Next month's rent", 'Money you saved to learn with'], right: 1, why: 'If prices are down when rent is due, you would have to sell at a loss.' } },
  fund: { title: 'One share, 500 companies', time: '2 min', body: [
    ['What a fund is', 'A fund is a basket of many shares that you buy as one. The S&P 500 fund holds about 500 of the largest US companies.'],
    ['Why people use them', 'If you own one company and it struggles, all your money feels it. In a basket of hundreds, one bad company matters much less.'],
    ['What a fund cannot do', 'When the whole market falls, the fund falls too. Spreading your money lowers the risk from one company, not from the market.'],
  ], quiz: { q: 'What does a fund protect you from most?', options: ['One company doing badly', 'The whole market falling', 'Fees'], right: 0, why: 'A basket spreads your money, so one bad company has a smaller effect.' } },
  kwacha: { title: 'Dollars and kwacha', time: '1 min', body: [
    ['Two things move your money', 'US shares are priced in dollars. In kwacha, your balance changes when the share price moves and also when the exchange rate moves.'],
    ['It works both ways', 'If the dollar gets stronger against the kwacha, your balance in kwacha rises. If the kwacha gets stronger, it falls.'],
  ], quiz: { q: 'Your share price stays the same but the dollar gets stronger. Your kwacha balance:', options: ['Falls', 'Stays the same', 'Rises'], right: 2, why: 'Each dollar is now worth more kwacha, so the same shares are worth more in kwacha.' } },
  fees: { title: 'What fees do to your money', time: '1 min', body: [
    ['You pay to get in and out', `In this demo each buy costs ${fee} and each sell costs ${fee}. So a share has to rise a little over 2% before you are ahead.`],
    ['Trading often gets expensive', 'If you buy and sell the same $100 ten times, fees alone take about $18. Fewer, longer investments keep more money working for you.'],
  ], quiz: { q: 'Who pays more in fees on the same $100?', options: ['Someone who buys once and waits', 'Someone who trades every week', 'They pay the same'], right: 1, why: 'Every buy and every sell has a fee, so more trades cost more.' } },
  dividend: { title: 'Getting paid by companies', time: '2 min', body: [
    ['What a dividend is', 'Some companies share part of their profit with owners, often every three months. If you own a slice of a share, you get a slice of the payment.'],
    ['Not every company pays', 'Many fast-growing companies keep the money to grow instead. A company can also cut or stop its dividend at any time.'],
    ['US tax comes off first', 'The US normally keeps 30% of dividends paid to people in countries without a tax treaty with it. You receive what is left. Selling at a profit can also matter for tax in Malawi, so ask an accountant.'],
  ], quiz: { q: 'A company pays you a $1 dividend and 30% US tax applies. You receive:', options: ['$1.00', '$0.70', '$0.30'], right: 1, why: '30% of $1 is 30 cents, which leaves 70 cents.' } },
  habit: { title: 'A little, often', time: '2 min', body: [
    ['Buying on a schedule', 'Many people put in the same amount every week or month. When prices are high it buys less, and when prices are low it buys more.'],
    ['It takes the guessing out', 'Nobody knows the best day to buy. A schedule means you stop trying to guess.'],
    ['It is not a guarantee', 'If prices keep falling, regular buying still loses money. It helps with timing, not with picking good investments.'],
  ], quiz: { q: 'What is the main benefit of buying on a schedule?', options: ['You always make a profit', 'You stop guessing the best day', 'There are no fees'], right: 1, why: 'It spreads your buys over many prices, so one bad day matters less.' } },
  scam: { title: 'Spotting investment scams', time: '2 min', body: [
    ['Guaranteed profit is the biggest sign', 'Nobody can promise a return on shares. If someone says you will double your money in a week, walk away.'],
    ['Look for pressure and secrets', 'Scams push you to act today, to bring in friends, or to send money to a personal mobile money number.'],
    ['Check the licence yourself', 'Anyone taking money to invest in Malawi should be licensed. Ask the Reserve Bank of Malawi directly, and never rely on a certificate someone sends you.'],
    ['Protect your account', 'EasyStocks will never ask for your PIN or password by phone, WhatsApp or SMS.'],
  ], quiz: { q: 'Someone on WhatsApp offers 30% profit a month, guaranteed. You should:', options: ['Send a small amount to test it', 'Ask friends to join too', 'Ignore it and report it'], right: 2, why: 'Real investments never guarantee profit. Early payouts are often used to win your trust.' } },
  plan: { title: 'Before you start', time: '2 min', body: [
    ['Emergency money first', 'Try to keep a few months of living costs somewhere safe that you can reach quickly.'],
    ['Pay off expensive loans', 'If a loan costs 30% a year, paying it off saves you 30%. Shares are very unlikely to beat that.'],
    ['Know your reason and your time', 'Money you need within a year or two is usually better kept out of shares. The longer you can wait, the more time you have to recover from falls.'],
  ], quiz: { q: 'You have an expensive loan and some spare cash. What usually comes first?', options: ['Buy shares', 'Pay down the loan', 'Borrow more to invest'], right: 1, why: 'Paying off the loan is a certain saving. A gain on shares is never certain.' } },

  safety: { title: 'Fees and safety', body: [
    ['Where we are today', 'This is a demo. EasyStocks is not licensed yet, no broker has been signed, and no real money or shares are involved.'],
    ['What you would pay', `The demo charges ${fee} on each buy and each sell, shown before you confirm. Adding and withdrawing money is free. The final fees may change.`],
    ['Exchange rate', 'The app shows the real middle rate published each day. A bank or authorised dealer sets its own rate, which is usually worse for you, and the live app would show that one before you confirm.'],
    ['Before real money', 'EasyStocks needs approval from the Reserve Bank of Malawi, an authorised dealer for dollars, and a licensed broker to buy and hold the shares.'],
  ] },
  risk: { title: 'Risks of investing', draft: true, body: [
    ['You can lose money', 'Share prices rise and fall. You may get back less than you put in, and you could lose all of it.'],
    ['Past prices prove nothing', 'A share that did well last year can do badly this year. Charts show what happened, not what will happen.'],
    ['The exchange rate adds risk', 'Your shares are in dollars. If the kwacha gets stronger, your balance in kwacha falls even when the share price does not.'],
    ['You may not get out at once', 'Selling, exchanging dollars and paying out take time. A shortage of foreign currency, a public holiday or a technical fault can add delays.'],
    ['Rules can change', 'New rules on investing, foreign currency or tax, in Malawi or abroad, can affect what you can buy, sell or withdraw.'],
    ['We do not give advice', 'EasyStocks shows information. It does not know your full situation and does not tell you what to buy. If you are unsure, talk to a licensed adviser.'],
  ] },
  terms: { title: 'Terms of use', draft: true, body: [
    ['This version is a demo', 'All money, prices and trades are made up. Nothing here is an offer to buy or sell real investments.'],
    ['Who can use the live service', 'You must be 18 or older, live in Malawi, and pass an identity check. One account per person.'],
    ['Your orders', 'You choose what to buy and sell. Once you confirm, an order cannot be undone. The final price can differ slightly from the one shown.'],
    ['Fees', 'Every fee is shown before you confirm. We will tell you before any fee changes.'],
    ['Your money and shares', 'In the live service, customer money and shares must be kept apart from the money EasyStocks uses to run its business.'],
    ['Keeping your account safe', 'Keep your PIN and password to yourself, and tell us at once if you think someone else has used your account.'],
    ['When we may stop an account', 'We may pause an account to follow the law, for example where fraud or money laundering is suspected.'],
    ['Complaints', 'The live service needs a clear complaints process and a named contact. This part is still to be written.'],
  ] },
  privacy: { title: 'Your privacy', draft: true, body: [
    ['The demo account', 'Its name, details, photo, settings and pretend trades are saved only on this phone or browser. They are not sent to us. Questions you type in Ask EasyStocks are answered inside the app and are never sent either.'],
    ['Test accounts', 'If you create a test account, our server keeps your name, your email or phone number, anything you add under My details, your photo if you choose one, a scrambled copy of your password and PIN, the kind of phone you log in with, and your pretend trades. If you sign in with Google or Apple, they tell us your name, email and an ID number for that account. The server is in Germany and is run by a company called Render.'],
    ['Who can see it', 'The people running the test can see your first name, district, part of your email or phone number, how and when you joined, when you were last here, how much virtual money you added and withdrew, how many trades you made, and any messages you send. They cannot see your password, your PIN, your photo, your full contact details or what you own.'],
    ['Deleting it', 'Open Profile and choose "Delete my account". Your details and history are removed from our server straight away. This is a short test, so we may also clear all test accounts when it ends.'],
    ['What the live service would need', 'By law we would have to check who you are. That means your name, contact details, an ID document, and where your money comes from.'],
    ['Who would see it', 'Only the companies needed to run your account, such as the broker and the payment provider, and authorities when the law requires it. We would not sell it.'],
    ['Your rights', "Malawi's Data Protection Act, 2024 gives you rights over your personal data. The Malawi Communications Regulatory Authority (MACRA) oversees it."],
  ] },
};
export const LESSONS = ['share', 'dollar', 'fall', 'fund', 'plan', 'fees', 'habit', 'kwacha', 'dividend', 'scam'];

export const GLOSSARY: [string, string][] = [
  ['Authorised dealer', 'A bank or company allowed by the Reserve Bank of Malawi to buy and sell foreign currency.'],
  ['Bear market', 'A long period of falling prices, often described as a drop of 20% or more.'],
  ['Broker', 'A licensed company that buys and sells shares for you.'],
  ['Bull market', 'A long period of rising prices.'],
  ['Custodian', 'A company that keeps shares safe on behalf of their owners.'],
  ['Diversify', 'To spread money over many investments so one bad result hurts less.'],
  ['Dividend', 'Part of a company\'s profit paid to the people who own its shares.'],
  ['ETF', 'Exchange-traded fund. A basket of investments you can buy as one share.'],
  ['Exchange', 'A marketplace where shares are bought and sold, such as the New York Stock Exchange.'],
  ['Exchange rate', 'How many kwacha one dollar costs.'],
  ['Fee', 'What you pay for a service, such as buying or selling a share.'],
  ['Fractional share', 'A slice of one share. It lets you start with a small amount.'],
  ['Fund', 'Many investments held together. You own a part of the whole basket.'],
  ['Index', 'A list of shares used to measure a market. The S&P 500 is one.'],
  ['Inflation', 'Prices of everyday things going up, so the same money buys less.'],
  ['KYC', 'Know your customer. The identity check that financial companies must do.'],
  ['Limit order', 'An order that waits until a share reaches a price you choose.'],
  ['Liquidity', 'How quickly you can turn something into cash without losing much on the price.'],
  ['Portfolio', 'Everything you have invested in, taken together.'],
  ['Risk', 'The chance that things turn out worse than you hoped, including losing money.'],
  ['Sector', 'A group of companies in the same kind of business, such as tech or health.'],
  ['Settlement', 'The step after a trade when the money and shares actually change hands. In the US it is normally the next working day.'],
  ['Share', 'A small part of a company that you can own. Also called a stock.'],
  ['Stop order', 'An order that sells if a share falls to a price you choose. It is used to limit a loss.'],
  ['Ticker', 'The short code for a share. AAPL is Apple.'],
  ['Volatility', 'How much and how often a price moves up and down.'],
  ['W-8BEN', 'A US form that tells the broker you are not a US taxpayer.'],
];

export const FAQ: [string, [string, string][]][] = [
  ['Getting started', [
    ['Is this real money?', 'No. This is a demo. The money is virtual and the prices are made up, so you can learn without losing anything.'],
    ['What is the least I can start with?', '$1. You buy a slice of a share instead of a whole one.'],
    ['Why do you need my ID?', 'Financial companies must check who their customers are. It helps stop fraud and money laundering. In the demo, no ID is collected.'],
    ['Can I have an account for my child?', 'No. The live service would be for people aged 18 and over.'],
  ]],
  ['Buying and selling', [
    ['When is the US market open?', 'The main session is Monday to Friday, 16:30 to 23:00 in Malawi, or 15:30 to 22:00 during US summer time. Since December 2026 some US exchanges also trade through most of the night on weekdays. The demo never closes.'],
    ['Can I lose more than I put in?', 'No. You cannot borrow to invest here, so the most you can lose is what you put in.'],
    ['Which share should I buy?', 'We cannot tell you that. EasyStocks gives information, not advice. The lessons can help you think it through.'],
    ['Can I cancel an order?', 'A normal buy or sell goes through straight away and cannot be undone. An order that is waiting for a price can be cancelled any time before it goes through.'],
    ['How do I buy at a lower price?', 'Open a share and choose "Wait for a price". Set the price and the amount. If the share gets there in time and you have the cash, it buys by itself.'],
    ['How do automatic buys work?', 'You choose a share, an amount, and weekly or monthly. The buy uses your cash. If there is not enough, it is skipped and you get a notification.'],
  ]],
  ['Money and fees', [
    ['How do I add money?', 'The plan is Airtel Money, TNM Mpamba and bank transfer. In the demo all three are pretend.'],
    ['How does Ask EasyStocks work?', 'It reads your question and does the sums inside the app, using real past prices. It is not a person and not an outside AI, so it cannot guess or make up a number. It only knows the past, and it does not give advice.'],
    ['What exchange rate will I get?', 'The live app would show the rate from an authorised dealer before you confirm. This version shows the real middle rate published each day.'],
    ['How long do withdrawals take?', 'In the demo they are instant. In the live app the sale has to settle and the dollars have to be exchanged first. We will publish real times before launch.'],
    ['Do I get dividends?', 'If a company or fund pays them, yes, even on a slice. The demo pays sample dividends four times a year and takes off 30% US tax first.'],
    ['Do I pay tax?', 'The US normally takes 30% of dividends paid to people in countries without a US tax treaty. For tax in Malawi, ask the Malawi Revenue Authority or an accountant.'],
  ]],
  ['Safety', [
    ['Is EasyStocks licensed?', 'Not yet. It cannot accept real money until the Reserve Bank of Malawi approves it.'],
    ['Who will hold my shares?', 'A licensed broker, not EasyStocks. No broker has been signed yet.'],
    ['What if the US broker fails?', 'US brokers that belong to SIPC have protection of up to $500,000 per customer, including up to $250,000 in cash. It does not cover falling prices. How it applies to EasyStocks customers will depend on the broker we sign.'],
    ['I forgot my PIN', 'In the demo, open Profile and load the sample account again. With a test account, log out, tap "Forgot password" and use your recovery code. That also removes the PIN.'],
    ['I forgot my password', 'Tap "Forgot password" on the login page and type the recovery code you saved when you created the account. Without the code we cannot let you back in during the test.'],
    ['Someone asked for my PIN', 'Do not share it. EasyStocks will never ask for your PIN or password.'],
  ]],
];
