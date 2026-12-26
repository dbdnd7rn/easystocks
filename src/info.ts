import { FEE, RATE } from './config';
import { group } from './format';
/** Lessons and safety notes. Edit the words here. */
export const INFO: Record<string, { title: string; time?: string; body: [string, string][] }> = {
  share: { title: 'What a share is', time: '1 min', body: [
    ['A small piece of a company', 'A company is split into many equal pieces called shares. If you own one, you own a small part of that company.'],
    ['How you can earn', 'If more people want the share, its price goes up and you can sell for more than you paid. Some companies also pay owners part of their profit, called a dividend.'],
    ['What you give up', 'Money in shares is not like money in a savings account. Nobody promises you will get it all back.'],
  ] },
  dollar: { title: 'How $1 can buy Apple', time: '1 min', body: [
    ['You buy a slice', 'One full share can cost hundreds of dollars. EasyStocks lets you buy part of one, so $1 gets you a small slice.'],
    ['The slice moves like the whole', 'If the share rises 5%, your slice rises 5% too. If it falls 5%, so does yours.'],
  ] },
  fall: { title: 'Why prices fall', time: '2 min', body: [
    ['Prices follow what people expect', 'Bad results, higher interest rates or worrying news can push a price down in one day, even for a strong company.'],
    ['Spread it out', 'If you own one company and it struggles, all your money feels it. A fund holds hundreds of companies, so one bad day at one of them matters less.'],
    ['Only invest what you can leave', 'Keep money for rent, school fees and emergencies out of shares. Falling prices hurt most when you are forced to sell.'],
  ] },
  kwacha: { title: 'Dollars and kwacha', time: '1 min', body: [
    ['Two things move your money', 'US shares are priced in dollars. In kwacha, your balance changes when the share price moves and also when the exchange rate moves.'],
    ['It works both ways', 'If the dollar gets stronger against the kwacha, your balance in kwacha rises. If the kwacha gets stronger, it falls.'],
  ] },
  safety: { title: 'Fees and safety', body: [
    ['Where we are today', 'This is a demo. EasyStocks is not licensed yet, no broker has been signed, and no real money or shares are involved.'],
    ['What you would pay', `The demo charges ${FEE * 100}% on each buy and each sell, shown before you confirm. Adding and withdrawing money is free. The final fees may change.`],
    ['Exchange rate', `The demo uses a sample rate of $1 = MK ${group(String(RATE))}. The live app would show the rate from an authorised dealer.`],
    ['Before real money', 'EasyStocks needs approval from the Reserve Bank of Malawi, an authorised dealer for dollars, and a licensed broker to buy and hold the shares.'],
  ] },
};
export const LESSONS = ['share', 'dollar', 'fall', 'kwacha'];
