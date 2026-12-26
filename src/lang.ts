/**
 * English is the source. Any text missing from the list stays in English.
 * CHICHEWA IS A FIRST DRAFT: have a fluent speaker check it before launch.
 * {x} is filled in by tr().
 */
export type Lang = 'en' | 'ny';
let lang: Lang = 'en';
export const setLang = (l: Lang) => { lang = l; };

const NY: Record<string, string> = {
  // getting in
  'Log in': 'Lowani', 'Create account': 'Tsegulani akaunti', 'Have an invite?': 'Mwaitanidwa?', 'Try the demo': 'Yesani zoyeserera', 'Forgot password': 'Mwaiwala mawu achinsinsi?', 'Have an account?': 'Muli ndi akaunti kale?',
  'Welcome back': 'Takulandiraninso', 'Start with $1': 'Yambani ndi $1', 'Email or phone number': 'Imelo kapena nambala ya foni', Password: 'Mawu achinsinsi', 'Your name': 'Dzina lanu',
  'Own a piece of big companies from $1': 'Khalani ndi gawo la makampani aakulu kuyambira $1',
  // home
  Home: 'Kunyumba', Market: 'Msika', Activity: 'Zochitika', Profile: 'Akaunti', 'Hello {x}': 'Moni {x}', 'Demo balance': 'Ndalama zoyeserera', '{x}, tap to switch': '{x}, dinani kuti musinthe',
  'Growth, last 30 days': 'Kukula, masiku 30 apitawa', 'Growth so far': 'Kukula mpaka pano', 'Gain or loss': 'Phindu kapena kuluza', 'Cash to invest': 'Ndalama zogulira',
  'Your shares': 'Magawo anu', 'Find more': 'Onani ena', '{x} shares': 'Magawo {x}', '{x} today': '{x} lero',
  'Auto-buy': 'Gulani zokha', Goals: 'Zolinga', Insights: 'Kusanthula', Learn: 'Phunzirani',
  'Finish setting up': 'Malizani kukonza akaunti', 'Verify your identity': 'Tsimikizani kuti ndinu ndani', 'Buy your first share': 'Gulani gawo lanu loyamba',
  'Demo with virtual money and sample prices': 'Zoyeserera: ndalama ndi mitengo si zenizeni',
  // market
  'Biggest moves today': 'Zosintha kwambiri lero', All: 'Zonse', Watching: 'Zomwe mukuyang\'anira', Funds: 'Thumba la magawo', Tech: 'Zaumisiri', 'Food and drink': 'Zakudya ndi zakumwa',
  Everyday: 'Za tsiku ndi tsiku', Fun: 'Zosangalatsa', Cars: 'Magalimoto', Money: 'Ndalama', Health: 'Zaumoyo', 'Energy and industry': 'Mphamvu ndi mafakitale', Travel: 'Maulendo', 'Outside the US': 'Kunja kwa America',
  'Sample prices, not live': 'Mitengo yachitsanzo, osati yeniyeni', Rising: 'Zokwera', Falling: 'Zotsika', 'A to Z': 'A mpaka Z', Popular: 'Zodziwika',
  // a share
  'Buy from $1': 'Gulani kuyambira $1', Sell: 'Gulitsani', 'Your slice': 'Gawo lanu', 'Worth now': 'Mtengo wake pano', 'You own': 'Muli ndi', 'Gain or loss, after fees': 'Phindu kapena kuluza',
  'About the company': 'Za kampaniyi', 'About this fund': 'Za thumbali', 'Lowest this year': 'Wotsika kwambiri chaka chino', 'Highest this year': 'Wokwera kwambiri chaka chino', 'Smallest order': 'Ndalama zochepa zogulira',
  'Sample prices, not live. Shares can fall as well as rise.': 'Mitengo yachitsanzo. Mtengo wa magawo ukhoza kutsika kapena kukwera.',
  'Head office': 'Likulu', Started: 'Idayamba', 'Price swings': 'Kusinthasintha kwa mtengo', 'Buy automatically': 'Gulani zokha', 'Set a price alert': 'Khazikitsani chenjezo la mtengo',
  // buying
  'Buy {x}': 'Gulani {x}', 'Sell {x}': 'Gulitsani {x}', 'Add {x}': 'Ikani {x}', 'Withdraw {x}': 'Tulutsani {x}', 'Add money': 'Ikani ndalama', Withdraw: 'Tulutsani', Continue: 'Pitirizani',
  'Check the details': 'Onetsetsani zonse', Edit: 'Sinthani', 'You pay': 'Mulipira', 'You get': 'Mulandira', 'You sell': 'Mugulitsa', 'You receive': 'Mulandira', 'Leaves your cash': 'Zichoka mu ndalama zanu',
  'Price per share': 'Mtengo wa gawo limodzi', 'Exchange rate': 'Mtengo wosinthira ndalama', 'Pay with': 'Lipirani ndi', 'Send to': 'Tumizani ku', Done: 'Zatheka',
  'Not enough cash for this': 'Ndalama zanu sizikwanira', 'You own a slice of {x}': 'Tsopano muli ndi gawo la {x}',
  'Virtual money. Nothing real was moved.': 'Ndalama zoyeserera. Palibe ndalama zenizeni zomwe zayenda.',
  'Virtual money. Shares can fall as well as rise, and the price may move slightly before you confirm.': 'Ndalama zoyeserera. Mtengo wa magawo ukhoza kutsika kapena kukwera, ndipo ukhoza kusintha pang\'ono musanatsimikize.',
  'Virtual money. No real payment is made, and the rate is a sample.': 'Ndalama zoyeserera. Palibe malipiro enieni, ndipo mtengo wosinthira ndi wachitsanzo.',
  'Enter your PIN': 'Lembani PIN yanu',
  // activity
  Shares: 'Magawo', Today: 'Lero', Yesterday: 'Dzulo', 'Added money': 'Mwaika ndalama', Withdrew: 'Mwatulutsa ndalama', 'Bought {x}': 'Mwagula {x}', 'Sold {x}': 'Mwagulitsa {x}', 'Nothing here yet': 'Palibe chilichonse pano',
  // profile
  Account: 'Akaunti', 'Your money': 'Ndalama zanu', Settings: 'Zokonda', 'Help and rules': 'Thandizo ndi malamulo', 'Language': 'Chilankhulo', 'Show balances in kwacha': 'Onetsani ndalama mu kwacha', 'Hide balances': 'Bisani ndalama',
  'Log out': 'Tulukani', Statements: 'Malipoti a akaunti', 'Price alerts': 'Machenjezo a mtengo', Notifications: 'Zidziwitso', 'Fees and safety': 'Zolipiritsa ndi chitetezo', 'Help centre': 'Thandizo',
  'Risks of investing': 'Zoopsa za kugula magawo', 'PIN lock': 'PIN yotetezera', 'Demo account, on this phone only': 'Akaunti yoyeserera, pa foni ino yokha', 'Test account, saved online': 'Akaunti yoyeserera, yosungidwa pa intaneti', 'Not licensed yet': 'Tilibe laisensi pano',
};
/** Translate a fixed text, filling {x} if given. */
export function tr(s: string, x?: string) {
  const out = lang === 'ny' ? NY[s] ?? s : s;
  return x === undefined ? out : out.replace('{x}', x);
}
